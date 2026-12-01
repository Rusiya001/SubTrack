import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Subscription, SubscriptionFilter } from '../../types/subscription'
import { filterSubscriptions } from '../../lib/subscriptions'
import { Icon } from '../ui/Icon'
import { SubscriptionRow } from './SubscriptionRow'
import { SubscriptionFilters } from './SubscriptionFilters'
import { CategoryLegend } from './CategoryLegend'
import { EmptySubscriptions } from './EmptySubscriptions'

type SubscriptionListProps = {
  subscriptions: Subscription[]
  showShares?: boolean
  storageWarning: boolean
  onAdd: () => void
  onSelect: (subscription: Subscription) => void
  onMarkPaid?: (subscription: Subscription) => void
  busy?: boolean
  isDemo?: boolean
  cloudBacked?: boolean
  onExploreDemo?: () => void
  children?: ReactNode
}

export function SubscriptionList({
  subscriptions,
  showShares = false,
  storageWarning,
  onAdd,
  onSelect,
  onMarkPaid,
  busy,
  isDemo = false,
  cloudBacked = false,
  onExploreDemo,
  children,
}: SubscriptionListProps) {
  const [filter, setFilter] = useState<SubscriptionFilter>('All subscriptions')
  const [search, setSearch] = useState('')
  const shown = filterSubscriptions(subscriptions, filter, search)

  function clearFilters() {
    setSearch('')
    setFilter('All subscriptions')
  }

  return (
    <div className="subscriptions-column">
      <section className="panel subscriptions-panel">
        <div className="section-heading">
          <div>
            <h2>
              {showShares ? 'A fair share for everyone' : 'Your subscriptions'}
              <span className="count-badge">{subscriptions.length}</span>
            </h2>
            <p>{showShares ? 'Full bill tracked. Equal shares, clearly laid out.' : 'The familiar faces on your monthly statement.'}</p>
          </div>
          <button className="icon-button" aria-label="Add a subscription" onClick={onAdd}>
            <Icon name="plus" size={19} />
          </button>
        </div>
        {subscriptions.length > 0 && <SubscriptionFilters
          filter={filter}
          search={search}
          showShares={showShares}
          onFilterChange={setFilter}
          onSearchChange={setSearch}
        />}
        <div className="table-scroll">
          {subscriptions.length === 0 ? (
            <EmptySubscriptions shared={showShares} onAdd={onAdd} onExploreDemo={onExploreDemo} />
          ) : <table>
            <thead>
              <tr>
                <th>SUBSCRIPTION</th>
                <th>{showShares ? 'YOUR SHARE' : 'AMOUNT'}</th>
                <th>NEXT PAYMENT</th>
                <th>{showShares ? 'SPLIT' : 'STATUS'}</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map(item => (
                <SubscriptionRow key={item.id} item={item} showShares={showShares} onSelect={onSelect} onMarkPaid={onMarkPaid} busy={busy} />
              ))}
            </tbody>
          </table>}
          {subscriptions.length > 0 && shown.length === 0 && (
            <div className="empty-state">
              <Icon name="search" size={28} />
              <h3>No subscriptions here.</h3>
              <p>{search ? 'Try a different name or category.' : 'Add a subscription or choose another filter.'}</p>
              <button className="secondary-button" onClick={clearFilters}>Clear filters</button>
            </div>
          )}
        </div>
        <div className="table-footer">
          <span>
            {shown.length} subscription{shown.length !== 1 ? 's' : ''}
            <span className="footer-separator">·</span>
            {showShares ? 'Equal splits include you' : 'A little awareness goes a long way'}
          </span>
          <span className="local-label">
            <Icon name="check" size={13} />{isDemo ? 'Demo changes are temporary' : cloudBacked ? 'Saved to your account' : storageWarning ? 'Session only' : 'Saved on this device'}
          </span>
        </div>
      </section>
      <CategoryLegend />
      {children}
    </div>
  )
}
