import type { Subscription } from '../types/subscription'
import { categories, initialSubscriptions } from '../data/subscriptions'
import { parseDate } from '../utils/date'

export const subscriptionStorageKey = 'subtrack-subscriptions-v1'
export const profileStorageKey = 'subtrack-name'

function isStoredDate(value: unknown): value is string {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(parseDate(value).getTime())
}

function isSubscription(value: unknown): value is Subscription {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>

  return typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.plan === 'string'
    && categories.some(category => category === item.category)
    && typeof item.amount === 'number'
    && Number.isFinite(item.amount)
    && item.amount > 0
    && (item.cycle === 'Monthly' || item.cycle === 'Yearly')
    && isStoredDate(item.nextDate)
    && isStoredDate(item.lastUsed)
    && typeof item.members === 'number'
    && Number.isInteger(item.members)
    && item.members >= 1
    && typeof item.paused === 'boolean'
    && typeof item.brand === 'string'
}

export function loadSubscriptions(): Subscription[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(subscriptionStorageKey) ?? 'null')
    if (Array.isArray(saved) && saved.every(isSubscription)) return saved
  } catch {
    // Keep the workspace usable when storage is blocked or its contents are invalid.
  }

  return initialSubscriptions()
}
