import type { Subscription } from './subscription'
import type { PaymentRecord } from './payment'

export type SubscriptionRepository = {
  list: (signal?: AbortSignal) => Promise<Subscription[]>
  save: (subscription: Subscription, existing: boolean) => Promise<Subscription>
  remove: (id: string) => Promise<void>
  markUsed: (id: string, date: string) => Promise<Subscription>
  importSubscriptions: (subscriptions: Subscription[]) => Promise<void>
  markPaid: (subscription: Subscription) => Promise<Subscription>
  paymentHistory: (subscriptionId: string, signal?: AbortSignal) => Promise<PaymentRecord[]>
}
