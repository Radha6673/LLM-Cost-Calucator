-- Explicitly grant table and RPC execution privileges to service_role.
-- Direct anon/authenticated access remains blocked by RLS and lack of grants.

grant usage on schema public to service_role;

grant select, insert, update, delete on table public.reports to service_role;
grant select, insert, update, delete on table public.llm_intake_usage to service_role;

grant execute on function public.get_daily_llm_spend_usd(date) to service_role;
