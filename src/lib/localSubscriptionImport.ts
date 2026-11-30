import type { Subscription } from '../types/subscription'
import { loadSubscriptions } from './storage'
import { isSubscription, isUuid } from './subscriptionValidation'

export type LocalSubscriptionImport = {
  load: () => Subscription[]
  prepare: () => Subscription[]
  complete: () => void
}

export function localSubscriptionImport(userId: string): LocalSubscriptionImport {
  const receiptKey = `subtrack-cloud-import:${userId}`
  const planKey = `${receiptKey}:plan`

  function load() {
    try {
      if (localStorage.getItem(receiptKey) === 'done') return []
      const plan: unknown = JSON.parse(localStorage.getItem(planKey) ?? 'null')
      if (Array.isArray(plan) && plan.every(isSubscription)) return plan
    } catch { /* Keep the original account-scoped records as a fallback. */ }
    return loadSubscriptions(userId)
  }

  return {
    load,
    prepare() {
      const source = load()
      const plan = source.map(item => ({ ...item, id: isUuid(item.id) ? item.id : crypto.randomUUID() }))
      // Persist assigned IDs before uploading, so retrying after a lost response is safe.
      if (source.some(item => !isUuid(item.id))) {
        try { localStorage.setItem(planKey, JSON.stringify(plan)) } catch {
          throw new Error('We couldn’t prepare the import on this device. Your original payments are still saved here.')
        }
      }
      return plan
    },
    complete() {
      try { localStorage.setItem(receiptKey, 'done') } catch { /* A retry is safe; cloud IDs are stable. */ }
      // Retain the original browser records and plan as a backup.
    },
  }
}
