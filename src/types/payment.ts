import type { Subscription } from './subscription'

export type PaymentRecord = {
  id: string
  subscriptionId: string
  amount: number
  currency: 'LKR'
  cycle: Subscription['cycle']
  dueDate: string
  paidOn: string
  nextDate: string
  billingDay: number
  billingMonth: number
  createdAt: string
}

export type PaymentHistoryLoader = (subscriptionId: string, signal?: AbortSignal) => Promise<PaymentRecord[]>
