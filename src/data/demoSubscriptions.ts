import type { Subscription } from '../types/subscription'
import { dateKey, today } from '../utils/date'

export function createDemoSubscriptions(referenceDate = today()): Subscription[] {
  function offsetDate(offset: number) {
    const date = new Date(referenceDate)
    date.setDate(date.getDate() + offset)
    return dateKey(date)
  }

  return [
    { id: 'netflix', name: 'Netflix', plan: 'Premium plan', category: 'Entertainment', amount: 2490, cycle: 'Monthly', nextDate: offsetDate(2), lastUsed: offsetDate(-1), members: 3, paused: false, brand: 'netflix' },
    { id: 'spotify', name: 'Spotify', plan: 'Duo plan', category: 'Entertainment', amount: 690, cycle: 'Monthly', nextDate: offsetDate(5), lastUsed: offsetDate(0), members: 2, paused: false, brand: 'spotify' },
    { id: 'adobe', name: 'Adobe', plan: 'Creative Cloud', category: 'Productivity', amount: 4350, cycle: 'Monthly', nextDate: offsetDate(8), lastUsed: offsetDate(-2), members: 1, paused: false, brand: 'adobe' },
    { id: 'google', name: 'Google One', plan: '100 GB storage', category: 'Productivity', amount: 650, cycle: 'Monthly', nextDate: offsetDate(12), lastUsed: offsetDate(-3), members: 1, paused: false, brand: 'google' },
    { id: 'gym', name: 'Gym', plan: 'Monthly membership', category: 'Lifestyle', amount: 4500, cycle: 'Monthly', nextDate: offsetDate(15), lastUsed: offsetDate(-47), members: 1, paused: false, brand: 'gym' },
    { id: 'internet', name: 'Home internet', plan: 'Fibre connection', category: 'Utilities', amount: 3990, cycle: 'Monthly', nextDate: offsetDate(20), lastUsed: offsetDate(0), members: 1, paused: false, brand: 'wifi' },
    { id: 'phone', name: 'Phone', plan: 'Mobile plan', category: 'Utilities', amount: 1750, cycle: 'Monthly', nextDate: offsetDate(25), lastUsed: offsetDate(0), members: 1, paused: false, brand: 'phone' },
  ]
}
