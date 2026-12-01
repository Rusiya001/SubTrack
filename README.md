# SubTrack

A calm workspace for recurring payments, built with React, TypeScript, and Vite.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build:

```sh
npm run build
npm run preview
```

## First interface

- Overview with a next-30-days total in Sri Lankan rupees, active subscriptions, and shared plans.
- An empty personal workspace starting at Rs. 0, with an “Add your first subscription” prompt.
- Optional demo mode with seven editable example payments totaling Rs. 18,420. Demo changes are temporary and kept separate from personal subscriptions and profile preferences.
- Add, edit, pause, and delete subscriptions; search by name, plan, or category.
- Monthly and yearly billing, a payment calendar, and equal splits for shared subscriptions.
- Mark bills as paid, keep payment history, and advance the next due date by one billing period.
- A usage reminder after 30 days without a check-in. The Gym example starts at 47 days.
- Responsive layouts, keyboard-accessible dialogs, and reduced-motion support.
- Account-backed subscription storage in Supabase, with loading states, retries, and server-confirmed changes.
- An optional import for this account’s earlier browser-only payments. Original browser records are retained as a backup.
- Display-name preferences stay on this device; subscription payments are available wherever you sign in.

Choose **Explore demo** on the account screen, in the header, or in an empty workspace to try the examples.
**Exit demo** returns to the account screen for guests or your personal workspace when signed in.
Reloading restores your account session and exits demo mode.
The upgrade from the first prototype removes untouched sample records while preserving
user-created or customized subscriptions. The original browser-storage entry is kept as a backup.

Accounts use Supabase Auth. Signed-in subscriptions are loaded from and saved to `public.subscriptions`
through Supabase’s Data API. Each request uses the signed-in user’s token and the public project key;
database Row Level Security enforces ownership. A new account starts empty and does not silently
inherit another account’s or the old anonymous prototype’s payments. Old unowned storage is preserved.
Shared plans show calculated equal shares, without collecting or settling payments. The dashboard
tracks full bill amounts. After paying a provider, choose **Mark as paid** to record that bill
and advance its next due date. Bank connections and automatic cancellation are not implemented.
Changes from other devices appear on reload,
when returning to the app, or when choosing **Refresh payments**; live push updates are not implemented.

Fonts load from Google Fonts when available, with system-font fallbacks. Brand marks and illustrations are drawn locally.

## Enable accounts

1. Create a project at [Supabase](https://supabase.com/dashboard). Save the database password privately;
   the frontend does not need it.
2. From the project’s **Connect** dialog, copy the **Project URL** and **publishable key**.
   Use a key starting with `sb_publishable_`. Secret and service-role keys are not accepted by the frontend.
3. Copy `.env.example` to `.env.local` and replace its example values:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
   ```

4. In **Authentication → URL Configuration**, set the development Site URL to `http://localhost:5173`.
   Add `http://localhost:5173/**` and `http://127.0.0.1:5173/**` to the allowed redirect URLs.
   If you use another port, add that origin too.
5. Enable email/password sign-in and keep email confirmation enabled. The forms require at least
   eight characters for new passwords; align the project’s password policy with that or use a stricter policy.
   Keep Supabase’s default confirmation and recovery link templates using `{{ .ConfirmationURL }}`.
6. Configure email delivery. Supabase’s built-in email sender is restricted to project team addresses
   and is rate-limited; use the email associated with your project team for initial testing.
   Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before inviting other users.
7. Restart `npm run dev` after changing environment values.

Until configured, the account screens explain that account access is being set up. Forms are disabled,
and guest demo mode remains available. No fake account is created locally.

When hosting, set the same two public variables in the host’s build environment, set Supabase’s
Site URL to your HTTPS domain, and allow its confirmation and recovery URLs. Use exact production
URLs such as `https://YOUR_DOMAIN/` and `https://YOUR_DOMAIN/?auth=reset`; local wildcards are for development.
Rebuild after changing Vite environment values. `.env.local` and other private environment files are ignored by Git.

### Account behavior

- Sign-up supports email confirmation; sign-in opens the authenticated workspace.
- Forgot password sends a recovery link. The reset page requires a valid Supabase session.
- Confirmation and recovery tokens are checked with Supabase and removed from the address bar.
- Sessions restore on reload, renew before expiry, and synchronize sign-out between browser tabs.
- Sign-out clears access on this device immediately and attempts to revoke its refresh session remotely.
- Passwords are sent only to the configured Supabase Auth service and are never saved by the app.

The dependency-free client in `src/lib/authClient.ts` uses Supabase’s documented
[Auth REST API](https://github.com/supabase/auth/blob/master/openapi.yaml) and browser
[implicit callback flow](https://supabase.com/docs/guides/auth/sessions/implicit-flow).
React integration is in `useAuth`; forms and account layouts remain separate components.

### Live verification after connecting Supabase

1. Create an account and confirm its email. Sign in and verify the workspace starts at Rs. 0.
2. Add a subscription and verify it appears in Supabase’s Table Editor. Reload the app and verify it persists.
3. Sign out and sign in with a second account. Verify that the first account’s records are absent.
4. Request a reset email, follow its link, save a new password, then sign out and sign in with it.
5. Try an expired link and confirm it offers a new reset request.
6. Open two tabs and sign out in one; the other should return to account entry.
7. Explore the guest demo, change its examples, and exit; it must not change personal payments.
8. Sign into the same account in another browser or on another device. Verify it loads the same subscriptions.
9. Edit, pause, mark usage, and delete a payment; check that the database and app both reflect the change.

Live account creation and email delivery need your own project configuration. Automated tests use a mocked Auth service.

## Create the subscriptions table

1. In your Supabase project, open **SQL Editor** and choose **New query**.
2. Open `supabase/migrations/202612010001_create_subscriptions.sql` from this project.
3. Copy the entire file into the SQL Editor and click **Run** once.
4. A successful run creates `public.subscriptions`. Open **Table Editor** to find it.
   The table starts empty; the migration does not insert example payments.
5. Row Level Security is enabled with four policies. Signed-in users may read, add, edit,
   and delete only their own rows; anonymous clients have no table access.

The migration creates the table and its rules together in a transaction. It does not remove
existing tables or records. It is prepared for manual execution. Once the table and its policies
exist, the signed-in app uses them automatically. Do not rerun the migration if the table is already present.

The table matches the subscription form, uses exact decimal amounts in LKR, and references
the signed-in account through `user_id`. The `members` field currently records an equal-split
headcount; actual shared access between accounts will need a separate membership model.

See [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
for how the policies enforce ownership.

### Enable payment history and Mark as paid

Run this update after creating the subscriptions table above. If you already created that table,
run only this new file; do not rerun the first migration.

1. Open **SQL Editor → New query** in your Supabase project.
2. Copy the entire contents of `supabase/migrations/202612010002_record_subscription_payments.sql`
   into the editor and click **Run** once.
3. Refresh SubTrack. Under an active subscription's next payment date, choose **Mark as paid**.
4. Review the bill amount and proposed next date, then confirm. Open a subscription and choose
   **View payment history** to see its latest 50 payment records.

The update adds `subscription_payments` and an authenticated `mark_subscription_paid` database
function. It preserves existing subscriptions and inserts no example records. The function records
the current full bill amount and advances the due date together in one transaction. Payment dates
use Sri Lanka time. Each account can read only its own history; the client cannot insert, edit, or
delete history directly. Deleting a subscription also deletes its payment history.

Monthly dates keep their billing day through shorter months: January 31 becomes February 28,
then March 31. Yearly February 29 bills return to that day in a leap year. Overdue payments advance
one scheduled period at a time. Usage check-ins remain separate, and paused subscriptions must be
resumed first. Duplicate requests for a recorded period do not advance the date again. A changed
date or cycle requires refreshing before recording the payment.

This is a manual record of a payment already made to the provider. SubTrack does not charge a card
or transfer money. Demo payment history stays in memory and is cleared when leaving demo mode.

After running the update, record a payment and check that one history row appears and the next date
advances. Reload to confirm both persist. Sign in with another account and confirm that the first
account's history is absent. For optional database regression checks, run
`supabase/tests/subscription_payments.sql` as the project administrator in SQL Editor. It needs at
least one registered account, creates temporary test subscriptions inside a transaction, and rolls
back every test record when successful; if a check fails, run `ROLLBACK;` before retrying.

### Import earlier payments

After the first successful cloud load, the app checks for older payments stored under the current
account on this device. Choose **Import payments** to copy them to Supabase or **Later** to defer.
Unowned prototype records and other accounts’ records are never imported automatically.
Existing cloud records keep their current values. The importer assigns stable UUIDs before
uploading older non-UUID records, so interrupted imports can be retried without duplicating data.
Only after all IDs are confirmed in the account does it mark the import complete. The original
local records remain untouched as a backup; they are no longer the source for the dashboard.

Cloud read failures show a retry state instead of an empty account or demo data. Failed writes
keep the editor and entered values open, preserve confirmed records, and never display a success
message. Demo actions stay in memory and do not call the database.

## Code structure

```text
src/
  components/
    auth/            Account layout and reusable password fields
    dashboard/       Summary cards, usage reminder, and upcoming payments
    dialogs/         Help, settings, and reminders
    layout/          Sidebar, header, page heading, and footer
    subscriptions/   Reusable list, rows, filters, editor, and brand marks
    ui/              Shared icons, modal, and toast
  pages/             Account entry, workspace shell, and individual workspace screens
  hooks/             Auth sessions, subscription persistence, and profile state
  lib/               Auth and subscription APIs, async workspace store, import, and validation
  data/              Optional demo subscriptions, categories, and page descriptions
  types/             Shared TypeScript models
  utils/             Date and currency helpers
  styles/            Application styles and responsive layouts
  App.tsx            Account access, recovery flow, and guest demo entry
  index.css          Global typography and base styles
  main.tsx           React entry point
```

Pages compose the shared components. `SubscriptionList` is reused across the overview,
subscriptions, and shared-plan pages; filters and search stay local to each list.
Persistent data lives in hooks, and calculations in `lib/` are independent of React.
Keep component props typed and pass actions down through callbacks. Add new page
content under `pages/`, and put UI used by multiple screens under `components/`.

## Checks

```sh
npm test
npm run build
```

Tests cover account requests, recovery and expired links, session restoration and rotation,
sign-out races, account separation, database serialization and CRUD, pagination, delayed or failed
writes, stale loads, interrupted imports, empty startup, payment-date calculations, payment history,
atomic payment requests, and demo isolation. API responses are
mocked; tests do not create accounts, send emails, or change the live database. Verify the actual
RLS policies with two registered accounts using the live checklist above.
