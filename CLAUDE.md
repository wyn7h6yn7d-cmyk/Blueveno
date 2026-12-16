@AGENTS.md

# Blueveno — working notes for Claude

Premium dark trading journal + analytics SaaS. Production: https://www.blueveno.com. The product owner (Kenneth) writes in Estonian; reply in Estonian, write code/identifiers/docs in English.

## Stack (verified)
- Next.js 16 App Router (`app/`), React 19, TypeScript, Tailwind CSS 4 (tokens in `app/globals.css`), shadcn on Base UI, Recharts, framer-motion.
- Supabase: Auth (cookie session via `@supabase/ssr`, `middleware.ts` guards `/app/*`) and Postgres with RLS. **Data is read/written from the browser** with the publishable key (`lib/supabase/client.ts`) — RLS is the only authorization layer, so every table change needs correct policies and column grants.
- Service-role client (`lib/supabase/admin.ts`) is server-only, used by `/app/admin`.
- Stripe: SDK + webhook signature check exist, but the webhook does not update `user_profiles` yet (premium is granted manually by admin).
- Vercel (analytics, `VERCEL_URL` handling in `lib/site-url.ts`). No CI workflows in the repo. Deploy assumed to be Vercel Git integration on `main` — verify before relying on it.

## Commands
- `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck`
- `npm run test:stats` (node test runner via tsx). Other `*.test.ts` files exist outside that script (`lib/behavior`, `lib/capital`, `lib/charts`, `lib/reports`, `lib/journal`, `lib/trades`, `lib/v2`); run them with `npx tsx --test <files>`.

## Data model (supabase/migrations — applied manually in the SQL editor, not via CLI)
- `journal_entries`: one row = one **trading day / symbol entry**, not an individual trade. P&L is stored as text in `r_value` (parsed by `parsePnlAmount` in `lib/user-data/kpi.ts`, comma decimals). `entry_time` is usually "Day close". Tags: setup, mistake (`tag`), `session_tag`, `market_condition`, mood, discipline booleans, `rule_checks` jsonb, `account_id`.
- `trading_accounts` (types Live/Demo/Challenge/Funded/Other, currency, starting_balance); `user_profiles.active_trading_account_id` is the active account. All journal queries filter by `user_id` + `account_id`.
- `user_profiles`: trial/premium/admin flags (`journal_write_allowed()` gates writes), `weekly_reflections`, `personal_rules`.
- Select strings are duplicated across hooks (`lib/*/use-*-data.ts`, `lib/user-data/journal-entry-columns.ts`); keep them in sync when adding columns.

## Product rules
- Journal opens on Add entry by default (`lib/journal/journal-tab.ts`).
- Sessions: fixed UTC FX windows in `lib/trading-session.ts`; `lib/session.ts` maps them to DB tags. The Add-entry session tag follows the live clock until the user picks one; "Auto" returns control to the clock.
- Never show sample numbers as real user data; marketing must not claim features that do not exist (e.g. automatic import/fills — not implemented).

## Design
- Dark-only (`html.dark`, `color-scheme: dark`). Deep navy + electric blue, see `docs/DESIGN_SYSTEM.md`. Use `.blueveno-scrollbar` on scroll containers.
- Three component layers coexist: `components/ui` (shadcn), `components/app` + `components/dashboard` (current app), `components/v2` (newer primitives). Prefer `components/v2` + `lib/ui/*-surface.ts` for new work; `components/landing` is mostly legacy (home uses `components/marketing/blueveno-home`).
- Respect `prefers-reduced-motion`; keep keyboard focus visible.

## Safety rules
- Never commit `.env*` or secrets. Never run migrations against production or deploy without Kenneth's explicit go-ahead.
- New migrations: additive and idempotent (`if not exists`, `drop policy if exists`), no destructive changes to existing data.
- Small, reviewable PRs; run typecheck, lint and tests before pushing.
