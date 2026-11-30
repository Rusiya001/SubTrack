import type { SubscriptionFilter } from '../../types/subscription'
import { Icon } from '../ui/Icon'

const filters: SubscriptionFilter[] = ['All subscriptions', 'Active', 'Shared', 'Paused']

type SubscriptionFiltersProps = {
  filter: SubscriptionFilter
  search: string
  showShares: boolean
  onFilterChange: (filter: SubscriptionFilter) => void
  onSearchChange: (search: string) => void
}

export function SubscriptionFilters({
  filter,
  search,
  showShares,
  onFilterChange,
  onSearchChange,
}: SubscriptionFiltersProps) {
  return (
    <div className="table-toolbar">
      <div className="filter-tabs" aria-label="Filter subscriptions">
        {filters.map(tab => (
          <button
            key={tab}
            className={filter === tab ? 'active' : ''}
            onClick={() => onFilterChange(tab)}
            aria-pressed={filter === tab}
          >
            {tab === 'All subscriptions' && showShares ? 'All shared' : tab}
          </button>
        ))}
      </div>
      <label className="search-field">
        <Icon name="search" size={16} />
        <input
          aria-label="Search subscriptions"
          placeholder="Search..."
          value={search}
          onChange={event => onSearchChange(event.target.value)}
        />
      </label>
    </div>
  )
}
