alter table public.consent_records drop constraint consent_records_policy_version_check;
alter table public.consent_records add constraint consent_records_policy_version_check
 check(policy_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(\.[1-9][0-9]{0,2})?$');
create or replace function public.record_consent(p_purpose text,p_granted boolean,p_version text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.ensure_active_user();
 if p_purpose not in('analytics','terms') or p_granted is null or p_version is null
  or p_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(\.[1-9][0-9]{0,2})?$' then raise exception 'Invalid consent.';end if;
 insert into public.consent_records(user_id,purpose,granted,policy_version) values(auth.uid(),p_purpose,p_granted,p_version);
end $$;
do $$declare definition text;begin
 definition:=pg_get_functiondef('telemetry.note_heatmap_failure(text,text)'::regprocedure);
 definition:=replace(definition,'''collection_unavailable''','''collection_unavailable'',''consent_unavailable''');
 execute definition;
end $$;
