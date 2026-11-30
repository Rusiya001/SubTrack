import { useEffect, useReducer, useState } from 'react'
import type { Subscription } from '../types/subscription'
import { loadSubscriptions, subscriptionStorageKey } from '../lib/storage'
import { dateKey, today } from '../utils/date'
import { createDemoSubscriptions } from '../data/demoSubscriptions'
import { subscriptionWorkspaceReducer } from '../lib/subscriptionWorkspace'

export function useSubscriptions() {
  const [workspace, dispatch] = useReducer(subscriptionWorkspaceReducer, undefined, () => ({
    personal: loadSubscriptions(),
    demo: null,
  }))
  const [storageWarning, setStorageWarning] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(subscriptionStorageKey, JSON.stringify(workspace.personal))
      setStorageWarning(false)
    } catch {
      setStorageWarning(true)
    }
  }, [workspace.personal])

  function saveSubscription(subscription: Subscription) {
    dispatch({ type: 'save', subscription })
  }

  function deleteSubscription(id: string) {
    dispatch({ type: 'delete', id })
  }

  function markSubscriptionUsed(subscription: Subscription) {
    dispatch({ type: 'mark-used', id: subscription.id, date: dateKey(today()) })
  }

  return {
    subscriptions: workspace.demo ?? workspace.personal,
    isDemo: workspace.demo !== null,
    startDemo: () => dispatch({ type: 'start-demo', subscriptions: createDemoSubscriptions() }),
    exitDemo: () => dispatch({ type: 'exit-demo' }),
    storageWarning,
    saveSubscription,
    deleteSubscription,
    markSubscriptionUsed,
  }
}
