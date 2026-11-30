import type { Subscription } from '../../types/subscription'
import { daysBetween, parseDate } from '../../utils/date'
import { money } from '../../utils/format'
import { Icon } from '../ui/Icon'

type UpcomingPaymentsProps = {
  upcoming: Subscription[]
  onSelect: (subscription: Subscription) => void
  onCalendar: () => void
}

export function UpcomingPayments({ upcoming, onSelect, onCalendar }: UpcomingPaymentsProps) {
  const thisWeek = upcoming.filter(item => daysBetween(item.nextDate) <= 7)

  return (
    <section className="panel upcoming-panel">
      <div className="section-heading">
        <h2>Coming up next</h2>
        <span className="subtle-icon"><Icon name="calendar" size={18} /></span>
      </div>
      <p className="upcoming-caption">A heads-up for the next 7 days.</p>
      <div className="upcoming-list">
        {thisWeek.map(item => (
          <button className="upcoming-item" key={item.id} onClick={() => onSelect(item)}>
            <span className="date-square">
              <small>{parseDate(item.nextDate).toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</small>
              <strong>{parseDate(item.nextDate).getDate()}</strong>
            </span>
            <span className="upcoming-details">
              <strong>{item.name}</strong>
              <small>{item.cycle} payment</small>
            </span>
            <strong className="upcoming-price">{money(item.amount)}</strong>
          </button>
        ))}
        {thisWeek.length === 0 && (
          <p className="no-upcoming">Nothing due this week. A little breathing room.</p>
        )}
      </div>
      <button className="calendar-link" onClick={onCalendar}>
        Open payment calendar <Icon name="calendar" size={15} />
      </button>
    </section>
  )
}
