alter table public.tests add column archived_at timestamptz;
alter table public.question_banks add column archived_at timestamptz;

-- Archiving unpublishes a paper; foreign keys and immutable results remain intact.
create function private.admin_archive_question_bank(p_bank_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare bank public.question_banks;
begin
 perform private.require_admin();
 select * into bank from public.question_banks where id=p_bank_id for update;
 if not found then raise exception 'Question bank not found.';end if;
 if bank.archived_at is not null then return;end if;
 if bank.imported_test_id is not null then
  update public.tests set archived_at=clock_timestamp(),status='coming_soon' where id=bank.imported_test_id and owner_id is null;
 end if;
 update public.question_banks set archived_at=clock_timestamp() where id=bank.id;
end $$;

-- These four releases changed collection/auth/runner code, not the public layouts.
create function telemetry.layout_version(recorded text) returns text language sql immutable set search_path='' as $$
 select case when recorded in ('99092b87d0b8','ad59def8fd62','5c78d31ea8d6','7493eb39977c') then 'studio-2026-12' else recorded end
$$;
revoke all on function telemetry.layout_version(text) from public,anon,authenticated;
do $$ declare definition text;begin
 definition:=pg_get_functiondef('telemetry.heatmap_report(text,text,integer,integer)'::regprocedure);
 if position('group by path,version,width' in definition)=0 then raise exception 'Unexpected heatmap report implementation';end if;
 definition:=replace(definition,'select path,version,width,sum(views)','select path,telemetry.layout_version(version) version,width,sum(views)');
 definition:=replace(definition,'group by path,version,width','group by path,telemetry.layout_version(version),width');
 definition:=replace(definition,'version=p_version','telemetry.layout_version(version)=p_version');
 execute definition;
end $$;
create function public.admin_archive_question_bank(p_bank_id uuid) returns void
language sql security invoker set search_path='' as $$select private.admin_archive_question_bank(p_bank_id)$$;
revoke all on function private.admin_archive_question_bank(uuid),public.admin_archive_question_bank(uuid) from public,anon,authenticated;
grant execute on function private.admin_archive_question_bank(uuid),public.admin_archive_question_bank(uuid) to authenticated;
revoke delete on public.tests,public.question_banks from authenticated;

create function private.get_attempt_clock(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare attempt public.attempts;
begin
 perform private.ensure_active_user();
 select * into attempt from public.attempts where id=p_attempt_id and user_id=auth.uid();
 if not found then raise exception 'Attempt not found.' using errcode='42501';end if;
 if private.is_guest_user() and not exists(select 1 from public.tests where id=attempt.test_id and slug='snap-mock-1') then
  raise exception 'Create a free account to take this mock.' using errcode='42501';end if;
 return jsonb_build_object('serverNow',clock_timestamp(),'deadlineAt',attempt.deadline_at);
end $$;
create function public.get_attempt_clock(p_attempt_id uuid) returns jsonb
language sql security invoker set search_path='' as $$select private.get_attempt_clock(p_attempt_id)$$;
revoke all on function private.get_attempt_clock(uuid),public.get_attempt_clock(uuid) from public,anon,authenticated;
grant execute on function private.get_attempt_clock(uuid),public.get_attempt_clock(uuid) to authenticated;

do $$ declare definition text;begin
 -- Record the existing production rule in migration history without rewriting results.
 definition:=pg_get_functiondef('private.submit_exam_attempt(uuid,jsonb,integer,uuid)'::regprocedure);
 definition:=replace(definition,'if clock_timestamp()<a.submit_after then raise exception ''Submission unlocks in the last 20 minutes.''; end if;','');
 execute definition;
 definition:=pg_get_functiondef('private.admin_publish_question_bank(uuid,jsonb)'::regprocedure);
 if position('required_count:=case bank_kind' in definition)=0 then raise exception 'Unexpected bank publisher implementation';end if;
 definition:=replace(definition,'if b.status=''imported'' then','if b.archived_at is not null then raise exception ''This bank is archived.'';end if; if b.status=''imported'' then');
 definition:=replace(definition,'required_count:=case bank_kind when ''full_length'' then 60 when ''sectional_sprint'' then 20 when ''daily_practice'' then 10 else 1 end;','required_count:=1;');
 definition:=replace(definition,'if jsonb_array_length(questions)<required_count then',
  'if p_details ? ''question_count'' and (coalesce(p_details->>''question_count'','''') !~ ''^[1-9][0-9]{0,2}$'' or (p_details->>''question_count'')::integer<>jsonb_array_length(questions)) then raise exception ''Question count does not match the filtered bank. Update the paper question count or filter.'';end if; if jsonb_array_length(questions)<required_count then');
 execute definition;
 -- An archived slug must not be silently republished by another upload.
 definition:=pg_get_functiondef('private.admin_upload_question_bank(jsonb)'::regprocedure);
 if position('if found and (existing.owner_id' in definition)=0 then raise exception 'Unexpected bank importer implementation';end if;
 definition:=replace(definition,'if found and (existing.owner_id','if found and existing.archived_at is not null then raise exception ''This mock is archived. Choose a new slug.'';end if; if found and (existing.owner_id');
 execute definition;
end $$;
