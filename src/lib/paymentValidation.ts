import type { PaymentRecord } from '../types/payment'
import { isDate } from './subscriptionValidation'

export function isPaymentRecord(value: unknown): value is PaymentRecord {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && typeof item.subscriptionId === 'string'
    && typeof item.amount === 'number' && item.amount > 0 && item.amount <= 1_000_000_000
    && Number(item.amount.toFixed(2)) === item.amount && item.currency === 'LKR'
    && (item.cycle === 'Monthly' || item.cycle === 'Yearly')
    && isDate(item.dueDate) && isDate(item.paidOn) && isDate(item.nextDate) && item.nextDate > item.dueDate
    && typeof item.billingDay === 'number' && Number.isInteger(item.billingDay) && item.billingDay >= 1 && item.billingDay <= 31
    && typeof item.billingMonth === 'number' && Number.isInteger(item.billingMonth) && item.billingMonth >= 1 && item.billingMonth <= 12
    && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt))
}
