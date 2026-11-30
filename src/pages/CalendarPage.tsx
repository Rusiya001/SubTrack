import { useState } from 'react'
import type { Subscription } from '../types/subscription'
import { dateKey, parseDate, today } from '../utils/date'
import { money } from '../utils/format'
import { Icon } from '../components/ui/Icon'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type CalendarPageProps = {
  subscriptions: Subscription[]
  onSelect: (subscription: Subscription) => void
}

function currentMonth() {
  const date = today()
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function CalendarPage({ subscriptions, onSelect }: CalendarPageProps) {
  const [month, setMonth] = useState(currentMonth)
  const firstDay = (month.getDay() + 6) % 7
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()

  function changeMonth(offset: number) {
    setMonth(previous => new Date(previous.getFullYear(), previous.getMonth() + offset, 1))
  }

  function paymentsOn(day: number) {
    return subscriptions.filter(item => {
      if (item.paused) return false
      const start = parseDate(item.nextDate)
      const target = new Date(month.getFullYear(), month.getMonth(), day, 12)
      if (target < start || (item.cycle === 'Yearly' && start.getMonth() !== month.getMonth())) return false
      return Math.min(start.getDate(), length) === day
    })
  }

  return (
    <section className="panel calendar-panel">
      <div className="section-heading">
        <h2>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="calendar-controls">
          <button className="icon-button previous" aria-label="Previous month" onClick={() => changeMonth(-1)}>
            <Icon name="chevron" />
          </button>
          <button className="secondary-button" onClick={() => setMonth(currentMonth())}>Today</button>
          <button className="icon-button" aria-label="Next month" onClick={() => changeMonth(1)}>
            <Icon name="chevron" />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {weekdays.map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
        {Array.from({ length: firstDay }, (_, index) => (
          <div className="calendar-day empty" key={`empty-${index}`} />
        ))}
        {Array.from({ length }, (_, index) => index + 1).map(day => {
          const isToday = dateKey(new Date(month.getFullYear(), month.getMonth(), day)) === dateKey(today())

          return (
            <div className={`calendar-day ${isToday ? 'is-today' : ''}`} key={day}>
              <span className="day-number">{day}</span>
              {paymentsOn(day).map(item => (
                <button className={`calendar-payment ${item.category.toLowerCase()}`} key={item.id} onClick={() => onSelect(item)}>
                  <span>{item.name}</span>
                  <small>{money(item.amount)}</small>
                </button>
              ))}
            </div>
          )
        })}
      </div>
      <p className="calendar-note">
        Monthly and yearly payments repeat from the next payment date. Select a payment to edit it.
      </p>
    </section>
  )
}
