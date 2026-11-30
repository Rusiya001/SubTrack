import { useEffect, useState } from 'react'
import type { Subscription } from '../types/subscription'
import { loadSubscriptions, subscriptionStorageKey } from '../lib/storage'
import { dateKey, today } from '../utils/date'

export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(loadSubscriptions)
  const [storageWarning, setStorageWarning] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(subscriptionStorageKey, JSON.stringify(subscriptions))
      setStorageWarning(false)
    } catch {
      setStorageWarning(true)
    }
  }, [subscriptions])

  function saveSubscription(subscription: Subscription) {
    setSubscriptions(previous =>
      previous.some(item => item.id === subscription.id)
        ? previous.map(item => item.id === subscription.id ? subscription : item)
        : [...previous, subscription],
    )
  }

  function deleteSubscription(id: string) {
    setSubscriptions(previous => previous.filter(item => item.id !== id))
  }

  function markSubscriptionUsed(subscription: Subscription) {
    setSubscriptions(previous => previous.map(item =>
      item.id === subscription.id ? { ...item, lastUsed: dateKey(today()) } : item,
    ))
  }

  return {
    subscriptions,
    storageWarning,
    saveSubscription,
    deleteSubscription,
    markSubscriptionUsed,
  }
}
