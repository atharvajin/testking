-- The public SECURITY INVOKER wrapper needs its private implementation callable.
-- The implementation retains private.require_admin(), including live-session/MFA checks.
grant execute on function private.security_alerts_feed() to authenticated;
