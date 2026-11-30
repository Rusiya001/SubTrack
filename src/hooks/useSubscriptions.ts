import { useEffect, useState, useSyncExternalStore } from 'react'
import type { SubscriptionRepository } from '../types/subscriptionRepository'
import { createSubscriptionsStore } from '../lib/subscriptionsStore'
import { localSubscriptionImport } from '../lib/localSubscriptionImport'

export function useSubscriptions(userId?: string, demoOnly = false, repository?: SubscriptionRepository) {
  // The workspace is keyed by account in App, so switching users always creates a fresh store.
  const [store] = useState(() => createSubscriptionsStore(repository, {
    demoOnly,
    migration: userId ? localSubscriptionImport(userId) : undefined,
  }))
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)

  useEffect(() => {
    const controller = new AbortController()
    void store.load(controller.signal)
    const refresh = () => { if (!store.getSnapshot().isDemo) void store.load(controller.signal) }
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh() }
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      controller.abort()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [store])

  return { ...state, ...store }
}
