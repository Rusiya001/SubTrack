import type { Subscription, SubscriptionFilter } from '../types/subscription'
import { daysBetween } from '../utils/date'

export function getSubscriptionSummary(subscriptions: Subscription[]) {
  const active = subscriptions.filter(item => !item.paused)
  const upcoming = active
    .filter(item => daysBetween(item.nextDate) >= 0 && daysBetween(item.nextDate) < 30)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
  const shared = active.filter(item => item.members > 1)

  return {
    active,
    upcoming,
    shared,
    total: upcoming.reduce((sum, item) => sum + item.amount, 0),
    monthly: active.reduce(
      (sum, item) => sum + (item.cycle === 'Yearly' ? item.amount / 12 : item.amount),
      0,
    ),
    savings: shared.reduce(
      (sum, item) => sum + (item.amount - item.amount / item.members) / (item.cycle === 'Yearly' ? 12 : 1),
      0,
    ),
    unused: active
      .filter(item => daysBetween(item.lastUsed) <= -30)
      .sort((a, b) => a.lastUsed.localeCompare(b.lastUsed))[0],
    overdue: active.filter(item => daysBetween(item.nextDate) < 0),
  }
}

export type SubscriptionSummary = ReturnType<typeof getSubscriptionSummary>

export function filterSubscriptions(
  subscriptions: Subscription[],
  filter: SubscriptionFilter,
  search: string,
) {
  const query = search.toLowerCase()

  return subscriptions.filter(item => {
    if (filter === 'Active' && item.paused) return false
    if (filter === 'Shared' && item.members <= 1) return false
    if (filter === 'Paused' && !item.paused) return false

    return `${item.name} ${item.plan} ${item.category}`.toLowerCase().includes(query)
  })
}
