import type { Subscription } from '../types/subscription'
import type { SubscriptionSummary } from '../lib/subscriptions'
import { UsageReminder } from '../components/dashboard/UsageReminder'
import { UpcomingPayments } from '../components/dashboard/UpcomingPayments'
import { MindfulCard } from '../components/dashboard/MindfulCard'
import { SubscriptionList } from '../components/subscriptions/SubscriptionList'

type OverviewPageProps = {
  subscriptions: Subscription[]
  summary: SubscriptionSummary
  name: string
  storageWarning: boolean
  isDemo?: boolean
  cloudBacked?: boolean
  busy?: boolean
  onExploreDemo?: () => void
  onAdd: () => void
  onSelect: (subscription: Subscription) => void
  onMarkPaid?: (subscription: Subscription) => void
  onMarkUsed: (subscription: Subscription) => void
  onCalendar: () => void
}

export function OverviewPage({
  subscriptions,
  summary,
  name,
  storageWarning,
  isDemo,
  cloudBacked,
  busy,
  onExploreDemo,
  onAdd,
  onSelect,
  onMarkPaid,
  onMarkUsed,
  onCalendar,
}: OverviewPageProps) {
  return (
    <>
      {summary.active.length > 0 && (
        <UsageReminder unused={summary.unused} name={name} onMarkUsed={onMarkUsed} busy={busy} />
      )}
      <div className="content-grid">
        <SubscriptionList
          subscriptions={subscriptions}
          storageWarning={storageWarning}
          isDemo={isDemo}
          cloudBacked={cloudBacked}
          onExploreDemo={onExploreDemo}
          onAdd={onAdd}
          onSelect={onSelect}
          onMarkPaid={onMarkPaid}
          busy={busy}
        />
        <aside className="right-column">
          <UpcomingPayments upcoming={summary.upcoming} onSelect={onSelect} onCalendar={onCalendar} />
          <MindfulCard />
        </aside>
      </div>
    </>
  )
}
