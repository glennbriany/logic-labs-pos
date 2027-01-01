-- Audit records and correction proposals are written only by validated SECURITY DEFINER RPCs.
revoke insert on table public.financial_correction_requests from authenticated;
revoke insert on table public.financial_correction_requests from anon,public;
drop policy if exists "financial corrections request" on public.financial_correction_requests;

revoke insert on table public.financial_audit_events from authenticated;
revoke insert on table public.financial_audit_events from anon,public;
drop policy if exists "financial audit insert" on public.financial_audit_events;

-- Keep the read permissions and role-scoped RLS policies in place.
grant select on table public.financial_correction_requests to authenticated;
grant select on table public.financial_audit_events to authenticated;
