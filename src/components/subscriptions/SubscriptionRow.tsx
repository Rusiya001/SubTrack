import type { Subscription } from '../../types/subscription'
import { daysBetween, shortDate } from '../../utils/date'
import { money } from '../../utils/format'
import { Brand } from './Brand'
import { Icon } from '../ui/Icon'

type SubscriptionRowProps = {
  item: Subscription
  showShares: boolean
  onSelect: (subscription: Subscription) => void
  onMarkPaid?: (subscription: Subscription) => void
  busy?: boolean
}

export function SubscriptionRow({ item, showShares, onSelect, onMarkPaid, busy }: SubscriptionRowProps) {
  const daysUntilPayment = daysBetween(item.nextDate)
  const dueClass = daysUntilPayment < 0 ? 'overdue' : daysUntilPayment <= 3 ? 'due-soon' : ''
  const dueLabel = daysUntilPayment < 0
    ? `${-daysUntilPayment} days overdue`
    : daysUntilPayment === 0 ? 'Today' : `In ${daysUntilPayment} days`

  return (
    <tr>
      <td>
        <button className="subscription-name" onClick={() => onSelect(item)}>
          <Brand subscription={item} />
          <span>
            <strong>
              {item.name}
              {item.members > 1 && (
                <span className="shared-inline" title={`Shared between ${item.members} people`}>
                  <Icon name="users" size={13} />
                </span>
              )}
            </strong>
            <small>{item.plan}</small>
          </span>
        </button>
      </td>
      <td className="amount-cell">
        <strong>{money(showShares ? item.amount / item.members : item.amount)}</strong>
        <small>/{item.cycle === 'Monthly' ? 'month' : 'year'}</small>
      </td>
      <td className="payment-cell">
        <span>{shortDate(item.nextDate)}</span>
        <small className={dueClass}>{dueLabel}</small>
        {onMarkPaid && !item.paused && (
          <button className="row-paid-button" type="button" aria-label={`Mark ${item.name} as paid`} onClick={() => onMarkPaid(item)} disabled={busy}>
            <Icon name="check" size={12} />Mark as paid
          </button>
        )}
      </td>
      <td>
        {showShares
          ? <span className="split-label">{item.members} people</span>
          : <span className={`status-badge ${item.paused ? 'paused' : ''}`}><span />{item.paused ? 'Paused' : 'Active'}</span>}
      </td>
      <td>
        <button className="row-menu" aria-label={`Edit ${item.name}`} onClick={() => onSelect(item)}>···</button>
      </td>
    </tr>
  )
}
