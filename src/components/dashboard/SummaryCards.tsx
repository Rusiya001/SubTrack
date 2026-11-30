import type { SubscriptionSummary } from '../../lib/subscriptions'
import { money } from '../../utils/format'
import { Icon } from '../ui/Icon'
import { Brand } from '../subscriptions/Brand'

type SummaryCardsProps = {
  summary: SubscriptionSummary
  onViewShared: () => void
}

function SpendingSparkline() {
  return (
    <svg className="sparkline" viewBox="0 0 135 38" fill="none" aria-hidden="true">
      <path d="m1 33 14-3 9 2 14-11 10 3 12-6 13 3 12-12 13 5 13-9 10 2 13-6" stroke="currentColor" strokeWidth="2" />
      <path d="m1 33 14-3 9 2 14-11 10 3 12-6 13 3 12-12 13 5 13-9 10 2 13-6v37H1Z" fill="url(#sparkline-fill)" />
      <defs>
        <linearGradient id="sparkline-fill" x1="70" y1="0" x2="70" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9ce1b4" stopOpacity=".2" />
          <stop offset="1" stopColor="#9ce1b4" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function SummaryCards({ summary, onViewShared }: SummaryCardsProps) {
  const { active, upcoming, total, monthly, shared } = summary

  return (
    <div className="stats-grid">
      <section className="stat-card spending-card">
        <div className="stat-label">
          <span><Icon name="wallet" size={17} />NEXT 30 DAYS</span>
          <span className="currency-tag">LKR</span>
        </div>
        <div className="total-amount">
          <span>Rs.</span> {total.toLocaleString('en-LK', { maximumFractionDigits: 2 })}
          <span className="amount-decimal">{Number.isInteger(total) ? '.00' : ''}</span>
        </div>
        <div className="spending-footer">
          <span><span className="mint-dot" />{upcoming.length} upcoming payments</span>
          {upcoming.length > 0 && <SpendingSparkline />}
        </div>
      </section>
      <section className="stat-card active-card">
        <div className="stat-label">
          <span>ACTIVE SUBSCRIPTIONS</span>
          <span className="stat-icon"><Icon name="layers" size={18} /></span>
        </div>
        <div className="stat-number">{active.length}<span>little commitments</span></div>
        <div className="stat-bottom">
          <span className="stacked-brands">
            {active.length > 0
              ? active.slice(0, 4).map(item => <Brand key={item.id} subscription={item} small />)
              : <span className="stat-empty-label">No active plans yet</span>}
          </span>
          <span>{money(monthly)}<small> / month</small></span>
        </div>
      </section>
      <section className="stat-card shared-card">
        <div className="stat-label"><span>BETTER TOGETHER</span><Icon name="users" size={19} /></div>
        <div className="stat-number">{shared.length}<span>shared subscriptions</span></div>
        <div className="shared-bottom">
          {shared.length > 0
            ? <span className="people-avatars"><i>You</i><i><Icon name="users" size={12} /></i></span>
            : <span className="stat-empty-label">No shared plans yet</span>}
          <button className="text-button" onClick={onViewShared}>
            View shared plans <Icon name="chevron" size={14} />
          </button>
        </div>
      </section>
    </div>
  )
}
