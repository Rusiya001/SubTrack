export type Category = 'Entertainment' | 'Productivity' | 'Lifestyle' | 'Utilities'
export type Subscription = {
  id: string
  name: string
  plan: string
  category: Category
  amount: number
  cycle: 'Monthly' | 'Yearly'
  nextDate: string
  lastUsed: string
  members: number
  paused: boolean
  brand: string
}

export type SubscriptionFilter = 'All subscriptions' | 'Active' | 'Shared' | 'Paused'
