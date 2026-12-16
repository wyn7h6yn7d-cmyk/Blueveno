-- SECURITY HARDENING — review before running. Additive and idempotent; no data is changed or deleted.
--
-- 1) user_profiles: the "user_profiles_update_own" policy lets a signed-in user update ANY column of
--    their own row (is_admin, manual_premium, premium_active, trial_ends_at, account_disabled, ...)
--    straight from the browser with the publishable key. Restrict client updates to the columns the
--    app actually writes. Admin actions use the service role and security-definer RPCs, which are
--    unaffected by these grants.
-- 2) journal_entries.account_id and user_profiles.active_trading_account_id are only FK-checked, so a
--    row can point at another user's trading account. Require ownership.
-- 3) seed_default_personal_rules(p_user_id) is callable for any user id. Only allow the caller's own id.

-- 1) Column-level update privileges on user_profiles
revoke update on table public.user_profiles from anon, authenticated;
grant update (active_trading_account_id, overview_onboarding_dismissed_at, updated_at)
  on table public.user_profiles to authenticated;

-- 2) Account ownership helper
create or replace function public.owns_trading_account(p_account_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trading_accounts ta
    where ta.id = p_account_id and ta.user_id = auth.uid()
  );
$$;

grant execute on function public.owns_trading_account(uuid) to authenticated;

drop policy if exists "journal_entries_insert_own" on public.journal_entries;
create policy "journal_entries_insert_own"
  on public.journal_entries
  for insert
  with check (
    auth.uid() = user_id
    and public.journal_write_allowed(auth.uid())
    and (account_id is null or public.owns_trading_account(account_id))
  );

drop policy if exists "journal_entries_update_own" on public.journal_entries;
create policy "journal_entries_update_own"
  on public.journal_entries
  for update
  using (auth.uid() = user_id and public.journal_write_allowed(auth.uid()))
  with check (
    auth.uid() = user_id
    and public.journal_write_allowed(auth.uid())
    and (account_id is null or public.owns_trading_account(account_id))
  );

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (active_trading_account_id is null or public.owns_trading_account(active_trading_account_id))
  );

-- 3) Seed only for yourself (SQL editor / service role calls have no auth.uid() and stay allowed)
create or replace function public.seed_default_personal_rules(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and p_user_id is distinct from auth.uid() then
    raise exception 'not allowed';
  end if;

  insert into public.personal_rules (user_id, title, category, is_active)
  values
    (p_user_id, 'Followed my plan', 'Behavior', true),
    (p_user_id, 'Respected my stop', 'Risk', true),
    (p_user_id, 'No revenge trade', 'Behavior', true),
    (p_user_id, 'No overtrading', 'Risk', true),
    (p_user_id, 'Waited for A+ setup', 'Entry', true)
  on conflict (user_id, lower(title)) do nothing;
end;
$$;
