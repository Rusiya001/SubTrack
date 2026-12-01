import type { Subscription } from '../types/subscription'
import { categories } from '../data/categories'
import { dateKey, parseDate } from '../utils/date'

export const isUuid = (value: string) => /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)

export function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(parseDate(value).getTime()) && dateKey(parseDate(value)) === value
}

export function isSubscription(value: unknown): value is Subscription {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && item.id.length > 0
    && typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 60
    && typeof item.plan === 'string' && item.plan.trim().length > 0 && item.plan.length <= 80
    && categories.some(category => category === item.category)
    && typeof item.amount === 'number' && Number.isFinite(item.amount)
    && item.amount > 0 && item.amount <= 1_000_000_000 && Number(item.amount.toFixed(2)) === item.amount
    && (item.cycle === 'Monthly' || item.cycle === 'Yearly')
    && isDate(item.nextDate) && isDate(item.lastUsed)
    && typeof item.members === 'number' && Number.isInteger(item.members) && item.members >= 1 && item.members <= 20
    && typeof item.paused === 'boolean'
    && typeof item.brand === 'string' && item.brand.trim().length > 0 && item.brand.length <= 40
}
