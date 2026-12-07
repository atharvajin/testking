-- Allow the application to record OTP send events in the central security log.
create or replace function public.record_security_audit(p_event text)
returns void
language plpgsql
security definer
set search_path=''
as $$
begin
 perform private.ensure_active_user();
 if p_event not in ('login_success','logout_local','logout_global','password_changed','admin_view','admin_heatmap_read','otp_requested') then raise exception 'Invalid audit event.';end if;
 if p_event like 'admin_%' then perform private.require_admin();end if;
 perform private.consume_security_limit('audit');
 insert into private.security_audit(actor_id,event) values(auth.uid(),p_event);
end $$;
revoke all on function public.record_security_audit(text) from public,anon,authenticated;
grant execute on function public.record_security_audit(text) to authenticated;
