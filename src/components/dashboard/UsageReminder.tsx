import type { Subscription } from '../../types/subscription'
import { daysBetween } from '../../utils/date'
import { money } from '../../utils/format'
import { Icon } from '../ui/Icon'

type UsageReminderProps = {
  unused?: Subscription
  name: string
  onMarkUsed: (subscription: Subscription) => void
  busy?: boolean
}

export function UsageReminder({ unused, name, onMarkUsed, busy }: UsageReminderProps) {
  return (
    <section className={`usage-nudge ${!unused ? 'all-good' : ''}`}>
      <span className="nudge-icon"><Icon name={unused ? 'sparkles' : 'check'} size={21} /></span>
      <div>
        <strong>{unused ? `Still making the most of ${unused.name}?` : `Looking good, ${name}.`}</strong>
        <p>
          {unused ? (
            <>
              You haven’t marked it as used in <b>{-daysBetween(unused.lastUsed)} days.</b>{' '}
              A little check-in could save you {money(unused.cycle === 'Yearly' ? unused.amount / 12 : unused.amount)}/mo.
            </>
          ) : 'Your subscriptions are getting some love. A little awareness makes a difference.'}
        </p>
      </div>
      {unused && (
        <button className="nudge-button" onClick={() => onMarkUsed(unused)} disabled={busy}>
          <Icon name="check" size={16} />I’m still using it
        </button>
      )}
      <span className="nudge-flower" aria-hidden="true">✳</span>
    </section>
  )
}
