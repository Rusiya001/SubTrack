import type { Subscription } from '../types/subscription'

export type SubscriptionWorkspace = {
  personal: Subscription[]
  demo: Subscription[] | null
}

export type WorkspaceAction =
  | { type: 'start-demo'; subscriptions: Subscription[] }
  | { type: 'exit-demo' }
  | { type: 'save'; subscription: Subscription }
  | { type: 'delete'; id: string }
  | { type: 'mark-used'; id: string; date: string }

export function subscriptionWorkspaceReducer(
  state: SubscriptionWorkspace,
  action: WorkspaceAction,
): SubscriptionWorkspace {
  if (action.type === 'start-demo') return { ...state, demo: action.subscriptions }
  if (action.type === 'exit-demo') return { ...state, demo: null }

  const current = state.demo ?? state.personal
  let updated: Subscription[]

  switch (action.type) {
    case 'save':
      updated = current.some(item => item.id === action.subscription.id)
        ? current.map(item => item.id === action.subscription.id ? action.subscription : item)
        : [...current, action.subscription]
      break
    case 'delete':
      updated = current.filter(item => item.id !== action.id)
      break
    case 'mark-used':
      updated = current.map(item => item.id === action.id ? { ...item, lastUsed: action.date } : item)
      break
  }

  return state.demo === null ? { ...state, personal: updated } : { ...state, demo: updated }
}
