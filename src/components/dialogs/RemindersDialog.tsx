import type { Subscription } from '../../types/subscription'
import { daysBetween, shortDate } from '../../utils/date'
import { money } from '../../utils/format'
import { Brand } from '../subscriptions/Brand'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'

type RemindersDialogProps = {
  unused?: Subscription
  overdue: Subscription[]
  upcoming: Subscription[]
  onMarkUsed: (subscription: Subscription) => void
  onSelect: (subscription: Subscription) => void
  onClose: () => void
  busy?: boolean
}

export function RemindersDialog({ unused, overdue, upcoming, onMarkUsed, onSelect, onClose, busy }: RemindersDialogProps) {
  return (
    <Modal title="A little heads-up." onClose={onClose}>
      <div className="reminders">
        {unused && (
          <div className="reminder">
            <Icon name="sparkles" />
            <div>
              <strong>{unused.name} could use a check-in</strong>
              <p>Not marked as used for {-daysBetween(unused.lastUsed)} days.</p>
              <button className="text-button" onClick={() => onMarkUsed(unused)} disabled={busy}>
                Mark as used today <Icon name="check" size={15} />
              </button>
            </div>
          </div>
        )}
        {overdue.map(item => (
          <button className="reminder reminder-payment" key={item.id} onClick={() => onSelect(item)}>
            <Brand subscription={item} />
            <div>
              <strong>{item.name} needs a date update</strong>
              <p>{money(item.amount)} · {shortDate(item.nextDate)} · overdue</p>
            </div>
          </button>
        ))}
        {upcoming.slice(0, 4).map(item => (
          <button className="reminder reminder-payment" key={item.id} onClick={() => onSelect(item)}>
            <Brand subscription={item} />
            <div>
              <strong>{item.name} is coming up</strong>
              <p>{money(item.amount)} · {shortDate(item.nextDate)}</p>
            </div>
          </button>
        ))}
        {!unused && !upcoming.length && !overdue.length && (
          <p>You’re all caught up. Enjoy a little peace of mind.</p>
        )}
      </div>
    </Modal>
  )
}
