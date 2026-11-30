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
- A usage reminder after 30 days without a check-in. The Gym example starts at 47 days.
- Responsive layouts, keyboard-accessible dialogs, and reduced-motion support.
- Browser storage for subscriptions and your display name. Missing or invalid saved data starts empty; blocked storage shows a session-only notice.

Choose **Explore demo** in the header or empty workspace to try the examples, then **Exit demo**
to return to your own payments. Reloading always returns to the personal workspace.
The upgrade from the first prototype removes untouched sample records while preserving
user-created or customized subscriptions. The original browser-storage entry is kept as a backup.

This is a local interface prototype. Shared plans show calculated equal shares, without collecting or settling payments. The dashboard tracks full bill amounts. Update the next payment date after paying a bill. There is no bank connection, account system, automatic cancellation, or cross-device synchronization yet.

Fonts load from Google Fonts when available, with system-font fallbacks. Brand marks and illustrations are drawn locally.

## Code structure

```text
src/
  components/
    dashboard/       Summary cards, usage reminder, and upcoming payments
    dialogs/         Help, settings, and reminders
    layout/          Sidebar, header, page heading, and footer
    subscriptions/   Reusable list, rows, filters, editor, and brand marks
    ui/              Shared icons, modal, and toast
  pages/             Overview, subscriptions, shared subscriptions, and calendar
  hooks/             Subscription persistence and profile state
  lib/               Subscription calculations, filtering, and storage validation
  data/              Optional demo subscriptions, categories, and page descriptions
  types/             Shared TypeScript models
  utils/             Date and currency helpers
  styles/            Application styles and responsive layouts
  App.tsx            Navigation, page composition, and action handlers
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

Tests cover empty startup, saved-data validation and migration, demo isolation, and the rendered empty workspace.
