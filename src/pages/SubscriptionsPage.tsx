import type { Subscription } from '../types/subscription'
import { SubscriptionList } from '../components/subscriptions/SubscriptionList'

type SubscriptionsPageProps = {
  subscriptions: Subscription[]
  storageWarning: boolean
  isDemo?: boolean
  cloudBacked?: boolean
  onExploreDemo?: () => void
  onAdd: () => void
  onSelect: (subscription: Subscription) => void
  onMarkPaid?: (subscription: Subscription) => void
  busy?: boolean
}

export function SubscriptionsPage(props: SubscriptionsPageProps) {
  return (
    <div className="content-grid full-width">
      <SubscriptionList {...props} />
    </div>
  )
}
