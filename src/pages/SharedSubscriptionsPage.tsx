import type { Subscription } from '../types/subscription'
import { money } from '../utils/format'
import { Icon } from '../components/ui/Icon'
import { SubscriptionList } from '../components/subscriptions/SubscriptionList'

type SharedSubscriptionsPageProps = {
  subscriptions: Subscription[]
  savings: number
  storageWarning: boolean
  isDemo?: boolean
  cloudBacked?: boolean
  onExploreDemo?: () => void
  onAdd: () => void
  onSelect: (subscription: Subscription) => void
  onMarkPaid?: (subscription: Subscription) => void
  busy?: boolean
}

export function SharedSubscriptionsPage({ subscriptions, savings, ...listProps }: SharedSubscriptionsPageProps) {
  const shared = subscriptions.filter(item => item.members > 1)

  return (
    <div className="content-grid full-width">
      <SubscriptionList subscriptions={shared} showShares {...listProps}>
        {shared.length > 0 && <div className="split-explanation">
          <Icon name="users" />
          <div>
            <strong>Sharing makes a difference.</strong>
            <p>
              Your equal splits could save you {money(savings)} per month. This is a planning
              estimate; payments and reimbursements aren’t processed here.
            </p>
          </div>
        </div>}
      </SubscriptionList>
    </div>
  )
}
