-- Core protections. Apply before the server-only auth UI; admin MFA is a separate rollout.
create or replace function private.session_is_active() returns boolean
language plpgsql stable security definer set search_path='' as $$
declare sid text:=auth.jwt()->>'session_id';
begin
 if auth.uid() is null or sid is null or sid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 return exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now()));
end $$;
revoke all on function private.session_is_active() from public,anon,authenticated;
grant execute on function private.session_is_active() to authenticated;

create or replace function private.ensure_active_user() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.session_is_active() then raise exception 'Please sign in again.' using errcode='42501'; end if;
 if exists(select 1 from public.profiles where id=auth.uid() and is_banned) then raise exception 'This account is blocked.' using errcode='42501'; end if;
end $$;
revoke all on function private.ensure_active_user() from public,anon,authenticated;
grant execute on function private.ensure_active_user() to authenticated;

-- Restrictive policies add a live-session check without broadening any existing owner policy.
do $$ declare t record;begin
 for t in select tablename from pg_tables where schemaname='public' and tablename not in ('exams','tests','sections') loop
  execute format('alter table public.%I enable row level security',t.tablename);
  execute format('create policy active_session_required on public.%I as restrictive for all to authenticated using ((select private.session_is_active())) with check ((select private.session_is_active()))',t.tablename);
 end loop;
end $$;

create table private.security_audit(
 id bigint generated always as identity primary key,
 occurred_at timestamptz not null default clock_timestamp(),
 actor_id uuid,event text not null,entity_table text,entity_id text
);
create index security_audit_time on private.security_audit(occurred_at);
alter table private.security_audit enable row level security;
revoke all on private.security_audit from public,anon,authenticated;
create table private.security_usage(
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null,window_start timestamptz not null,count integer not null,
 primary key(user_id,kind,window_start)
);
alter table private.security_usage enable row level security;
revoke all on private.security_usage from public,anon,authenticated;

create function private.consume_security_limit(p_kind text) returns void
language plpgsql security definer set search_path='' as $$
declare cap integer;seconds integer;bucket timestamptz;n integer;
begin
 perform private.ensure_active_user();
 case p_kind
 when 'start' then cap:=30;seconds:=3600;
 when 'content' then cap:=120;seconds:=60;
 when 'save' then cap:=180;seconds:=60;
 when 'submit' then cap:=30;seconds:=60;
 when 'telemetry' then cap:=30;seconds:=60;
 when 'audit' then cap:=30;seconds:=60;
 else raise exception 'Invalid operation.';
 end case;
 bucket:=to_timestamp(floor(extract(epoch from clock_timestamp())/seconds)*seconds);
 insert into private.security_usage values(auth.uid(),p_kind,bucket,1)
 on conflict(user_id,kind,window_start) do update set count=private.security_usage.count+1 where private.security_usage.count<cap
 returning count into n;
 if n is null then raise exception 'Too many requests. Please wait and retry.' using errcode='P0001';end if;
 if n=cap-1 then insert into private.security_audit(actor_id,event,entity_table) values(auth.uid(),'rate_limit_near',p_kind);end if;
end $$;
revoke all on function private.consume_security_limit(text) from public,anon,authenticated;

-- Guard the privileged implementations as well as their public invoker wrappers.
do $$ declare sig text;kind text;definition text;begin
 for sig,kind in select * from(values
 ('private.start_exam_attempt(uuid)','start'),
 ('private.save_exam_progress(uuid,jsonb,integer,uuid)','save'),
 ('private.submit_exam_attempt(uuid,jsonb,integer,uuid)','submit')) v(signature,operation) loop
  definition:=pg_get_functiondef(sig::regprocedure);
  if definition !~* '\mbegin\M' then raise exception 'Unexpected exam implementation: %',sig;end if;
  definition:=regexp_replace(definition,'\mbegin\M',format('begin perform private.consume_security_limit(%L);',kind),'i');
  execute definition;
 end loop;
end $$;

create or replace function private.get_exam_content(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.attempts;content jsonb;result jsonb;
begin
 perform private.consume_security_limit('content');
 select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
 if not found then raise exception 'Attempt not found.' using errcode='42501';end if;
 if private.is_guest_user() and (a.status='submitted' or not exists(select 1 from public.tests where id=a.test_id and slug='snap-mock-1')) then
  raise exception 'Create a free account to view your result or take this mock.' using errcode='42501';
 end if;
 if a.status<>'submitted' and clock_timestamp()>=a.deadline_at then raise exception 'Attempt expired.';end if;
 select to_jsonb(ac)-'attempt_id' into result from private.attempt_content ac where ac.attempt_id=a.id;
 if result is null then raise exception 'Attempt content not found.';end if;
 if a.status<>'submitted' then
  select coalesce(jsonb_agg(s||jsonb_build_object('questions',(
   select coalesce(jsonb_agg(q-'answer'-'correct_index'-'explanation'-'fastest_method'-'trap_details'),'[]'::jsonb) from jsonb_array_elements(s->'questions') q
  ))),'[]'::jsonb) into content from jsonb_array_elements(result->'sections') s;
  result:=jsonb_set(result,'{sections}',content);
 end if;
 return result||jsonb_build_object('server_now',clock_timestamp());
end $$;

alter policy runner_questions on public.questions using (
 exists(select 1 from public.sections s join public.attempts a on a.test_id=s.test_id
  where s.id=section_id and a.user_id=(select auth.uid()) and a.status='in_progress' and a.deadline_at>clock_timestamp())
);

-- Snapshots preserve the option permutation and corresponding correct index for the entire attempt.
create function private.shuffle_attempt_options() returns trigger
language plpgsql security definer set search_path='' as $$
declare section jsonb;question jsonb;sections jsonb:='[]';questions jsonb;options jsonb;answer integer;
begin
 for section in select value from jsonb_array_elements(new.sections) loop
  questions:='[]';
  for question in select value from jsonb_array_elements(section->'questions') loop
   if jsonb_array_length(question->'options')<>4 then raise exception 'Question options are invalid.';end if;
   select jsonb_agg(value order by position),min(position) filter(where old_position=(question->>'correct_index')::integer)
   into options,answer
   from(select value,(ordinality-1)::integer old_position,(row_number() over(order by gen_random_uuid())-1)::integer position from jsonb_array_elements(question->'options') with ordinality) shuffled;
   if answer is null then raise exception 'Question answer is invalid.';end if;
   question:=question||jsonb_build_object('options',options,'correct_index',answer);
   if question ? 'answer' then question:=question||jsonb_build_object('answer',answer);end if;
   questions:=questions||jsonb_build_array(question);
  end loop;
  sections:=sections||jsonb_build_array(section||jsonb_build_object('questions',questions));
 end loop;
 new.sections:=sections;return new;
end $$;
revoke all on function private.shuffle_attempt_options() from public,anon,authenticated;
create trigger shuffle_attempt_options before insert on private.attempt_content for each row execute function private.shuffle_attempt_options();

create function private.audit_sensitive_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare row_data jsonb;kind text;
begin
 row_data:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 if tg_table_schema='storage' and row_data->>'bucket_id'<>'question-banks' then return null;end if;
 if tg_table_name='attempts' then
  if tg_op='INSERT' then kind:='attempt_started';
  elsif tg_op='DELETE' then kind:='attempt_deleted';
  elsif new.status='submitted' and old.status<>'submitted' then kind:='attempt_submitted';
  elsif new.user_id<>old.user_id then kind:='attempt_claimed';end if;
 elsif exists(select 1 from public.profiles where id=auth.uid() and is_admin) then kind:='admin_'||lower(tg_op);end if;
 if kind is not null then insert into private.security_audit(actor_id,event,entity_table,entity_id) values(auth.uid(),kind,tg_table_schema||'.'||tg_table_name,row_data->>'id');end if;
 return null;
end $$;
revoke all on function private.audit_sensitive_change() from public,anon,authenticated;
do $$ declare t text;begin
 foreach t in array array['exams','tests','sections','questions','profiles','error_reports','question_banks','attempts'] loop
  execute format('create trigger security_audit after insert or update or delete on public.%I for each row execute function private.audit_sensitive_change()',t);
 end loop;
 if to_regclass('storage.objects') is not null then execute 'create trigger question_bank_security_audit after insert or update or delete on storage.objects for each row execute function private.audit_sensitive_change()';end if;
end $$;

create function public.record_security_audit(p_event text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.ensure_active_user();
 if p_event not in ('login_success','logout_local','logout_global','password_changed','admin_view','admin_heatmap_read') then raise exception 'Invalid audit event.';end if;
 if p_event like 'admin_%' then perform private.require_admin();end if;
 perform private.consume_security_limit('audit');
 insert into private.security_audit(actor_id,event) values(auth.uid(),p_event);
end $$;
revoke all on function public.record_security_audit(text) from public,anon,authenticated;
grant execute on function public.record_security_audit(text) to authenticated;

-- Replace the unbounded anonymous telemetry writer. The HTTP endpoint additionally verifies origin and login.
create or replace function public.log_page_view(p_session_id text,p_path text,p_referrer text,p_user_agent text,p_screen_width integer,p_screen_height integer,p_time_on_page_ms integer,p_dropped boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.consume_security_limit('telemetry');
 if p_session_id is null or length(p_session_id)>80 or p_path is null or p_path !~ '^(/|/exams|/(exams|tests)/[a-z0-9-]{1,80})$'
 or coalesce(p_screen_width,0) not between 0 and 16000 or coalesce(p_screen_height,0) not between 0 and 16000 or coalesce(p_time_on_page_ms,0) not between 0 and 86400000 then raise exception 'Invalid page view.';end if;
 insert into public.page_views(session_id,user_id,path,referrer,user_agent,screen_width,screen_height,time_on_page_ms,dropped)
 values(p_session_id,auth.uid(),p_path,null,null,p_screen_width,p_screen_height,p_time_on_page_ms,coalesce(p_dropped,false));
end $$;
revoke all on function public.log_page_view(text,text,text,text,integer,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.log_page_view(text,text,text,text,integer,integer,integer,boolean) to authenticated;

update storage.buckets set public=false,file_size_limit=3145728,allowed_mime_types=array['text/csv'] where id='question-banks';

create function private.prune_security_data() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from private.security_usage where window_start<now()-interval '2 days';
 delete from private.security_audit where occurred_at<now()-interval '180 days';
end $$;
revoke all on function private.prune_security_data() from public,anon,authenticated;
-- Scheduling and archive/alert delivery are verified separately; no paid service is enabled by this migration.
