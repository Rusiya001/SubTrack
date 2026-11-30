import type { Subscription } from '../types/subscription'
import { categories } from '../data/categories'
import { createDemoSubscriptions } from '../data/demoSubscriptions'
import { parseDate } from '../utils/date'

export const subscriptionStorageKey = 'subtrack-subscriptions-v2'
export const legacySubscriptionStorageKey = 'subtrack-subscriptions-v1'
export const profileStorageKey = 'subtrack-name'

export const subscriptionKeyForUser = (userId: string) => `${subscriptionStorageKey}:user:${userId}`
export const profileKeyForUser = (userId: string) => `${profileStorageKey}:user:${userId}`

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

function readSubscriptions(value: string | null): Subscription[] | null {
  if (value === null) return null
  const saved: unknown = JSON.parse(value)
  return Array.isArray(saved) && saved.every(isSubscription) ? saved : null
}

function isUntouchedLegacyExample(item: Subscription) {
  // Identify only the original examples, including their relative payment/usage dates.
  // Customized examples and user-created payments must survive the upgrade.
  const offsets: Record<string, number> = {
    netflix: 2, spotify: 5, adobe: 8, google: 12, gym: 15, internet: 20, phone: 25,
  }
  const offset = offsets[item.id]
  if (typeof offset !== 'number') return false

  const referenceDate = parseDate(item.nextDate)
  referenceDate.setDate(referenceDate.getDate() - offset)
  const example = createDemoSubscriptions(referenceDate).find(example => example.id === item.id)

  return example !== undefined && (Object.keys(example) as (keyof Subscription)[])
    .every(key => item[key] === example[key])
}

export function loadSubscriptions(userId?: string): Subscription[] {
  try {
    const current = localStorage.getItem(userId ? subscriptionKeyForUser(userId) : subscriptionStorageKey)
    if (current !== null) return readSubscriptions(current) ?? []
    // Older device-only records have no account owner. Never assign them implicitly.
    if (userId) return []

    const legacy = readSubscriptions(localStorage.getItem(legacySubscriptionStorageKey))
    return legacy?.filter(item => !isUntouchedLegacyExample(item)) ?? []
  } catch {
    // Keep the workspace usable when storage is blocked or its contents are invalid.
  }

  return []
}
