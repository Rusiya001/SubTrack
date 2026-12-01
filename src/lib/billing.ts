import type { Subscription } from '../types/subscription'
import type { PaymentRecord } from '../types/payment'
import { dateKey, parseDate } from '../utils/date'
import { isDate } from './subscriptionValidation'

export function nextBillingCycle(subscription: Subscription, history: PaymentRecord[] = []) {
  if (!isDate(subscription.nextDate)) throw new Error('The current billing date is invalid.')
  const due = parseDate(subscription.nextDate)
  const previous = [...history]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .find(item => item.subscriptionId === subscription.id && item.nextDate === subscription.nextDate && item.cycle === subscription.cycle)
  const billingDay = previous?.billingDay ?? due.getDate()
  const billingMonth = previous?.billingMonth ?? due.getMonth() + 1
  const first = new Date(due)
  first.setDate(1)
  if (subscription.cycle === 'Monthly') first.setMonth(first.getMonth() + 1)
  else first.setFullYear(first.getFullYear() + 1, billingMonth - 1, 1)
  if (first.getFullYear() > 9999) throw new Error('The next billing date is outside the supported range.')
  const end = new Date(first)
  end.setMonth(end.getMonth() + 1, 0)
  first.setDate(Math.min(billingDay, end.getDate()))
  return { nextDate: dateKey(first), billingDay, billingMonth }
}
