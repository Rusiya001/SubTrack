import type { AuthConfig } from '../types/auth'
import type { AuthClient } from './authClient'
import type { Subscription } from '../types/subscription'
import type { SubscriptionRepository } from '../types/subscriptionRepository'
import { isSubscription, isUuid } from './subscriptionValidation'

const columns = 'id,user_id,name,plan,category,amount,cycle,next_date,last_used,members,paused,brand'
const pageSize = 200

export class SubscriptionRequestError extends Error {
  constructor(message: string) { super(message); this.name = 'SubscriptionRequestError' }
}

function sessionError(): never {
  throw new SubscriptionRequestError('Your session has changed or expired. Please sign in again.')
}

function toRow(subscription: Subscription, userId: string) {
  if (!isSubscription(subscription) || !isUuid(subscription.id)) {
    throw new SubscriptionRequestError('Some subscription details are invalid. Please check the form and try again.')
  }
  return {
    id: subscription.id, user_id: userId, name: subscription.name, plan: subscription.plan,
    category: subscription.category, amount: subscription.amount, cycle: subscription.cycle,
    next_date: subscription.nextDate, last_used: subscription.lastUsed,
    members: subscription.members, paused: subscription.paused, brand: subscription.brand,
  }
}

function fromRow(value: unknown, userId: string): Subscription {
  if (typeof value !== 'object' || value === null) throw new SubscriptionRequestError('The saved payment could not be read. Please refresh and try again.')
  const row = value as Record<string, unknown>
  if (row.user_id !== userId) throw new SubscriptionRequestError('This payment does not belong to the current account.')
  const subscription = {
    id: row.id, name: row.name, plan: row.plan, category: row.category,
    amount: row.amount, cycle: row.cycle, nextDate: row.next_date, lastUsed: row.last_used,
    members: row.members, paused: row.paused, brand: row.brand,
  }
  if (!isSubscription(subscription) || !isUuid(subscription.id)) throw new SubscriptionRequestError('The saved payment has invalid details. Please refresh and try again.')
  return subscription
}

function apiError(status: number, payload: unknown) {
  const code = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>).code : ''
  if (status === 401) return new SubscriptionRequestError('Your session has expired. Please sign in again.')
  if (status === 403) return new SubscriptionRequestError('You don’t have permission to access this payment. Please sign in again or contact the site owner.')
  if (code === 'PGRST205' || code === '42P01') return new SubscriptionRequestError('Subscription storage is not ready yet. Please contact the site owner.')
  if (status === 429) return new SubscriptionRequestError('Too many requests. Please wait a moment and try again.')
  if (['23514', '23502', '22P02', '22003', '22008'].includes(String(code))) return new SubscriptionRequestError('Some subscription details are invalid. Please check the form and try again.')
  return new SubscriptionRequestError('We couldn’t complete that request. Your displayed payments have been kept. Please try again.')
}

export function createSubscriptionsApi(
  config: AuthConfig | null,
  auth: Pick<AuthClient, 'getSnapshot' | 'refreshSession'>,
  userId: string,
  send: typeof fetch = globalThis.fetch.bind(globalThis),
): SubscriptionRepository {
  function currentSession(checkExpiry = true) {
    const session = auth.getSnapshot().session
    if (!session || session.user.id !== userId || (checkExpiry && session.expiresAt * 1000 <= Date.now())) return sessionError()
    return session
  }

  async function request(
    method: string,
    query: Record<string, string> = {},
    body?: unknown,
    prefer = 'return=representation',
    signal?: AbortSignal,
  ) {
    if (!config) throw new SubscriptionRequestError('Subscription storage is not connected yet.')
    currentSession(false)
    await auth.refreshSession()
    const url = new URL(`${config.url}/rest/v1/subscriptions`)
    for (const [key, value] of Object.entries({ select: columns, user_id: `eq.${userId}`, ...query })) url.searchParams.set(key, value)

    for (let attempt = 0; attempt < 2; attempt++) {
      const session = currentSession()
      try {
        const response = await send(url.href, {
          method,
          headers: {
            apikey: config.publishableKey, Authorization: `Bearer ${session.accessToken}`,
            'Content-Type': 'application/json', 'Accept-Profile': 'public', 'Content-Profile': 'public',
            Prefer: prefer,
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
          cache: 'no-store',
        })
        signal?.throwIfAborted()
        currentSession()
        if (response.status === 401 && attempt === 0) { await auth.refreshSession(true); continue }
        const text = await response.text()
        let payload: unknown = null
        try { payload = text ? JSON.parse(text) : null } catch { /* Report a readable service error below. */ }
        if (!response.ok) throw apiError(response.status, payload)
        if (!Array.isArray(payload)) throw new SubscriptionRequestError('The payment service returned an incomplete response. Please refresh and try again.')
        const rows = payload.map(value => fromRow(value, userId))
        const totalValue = response.headers.get('Content-Range')?.split('/')[1]
        const total = totalValue && /^\d+$/.test(totalValue) ? Number(totalValue) : null
        return { rows, total }
      } catch (error) {
        if (signal?.aborted) throw error
        if (error instanceof SubscriptionRequestError) throw error
        throw new SubscriptionRequestError('We couldn’t reach your saved payments. Check your connection and try again.')
      }
    }
    return sessionError()
  }

  function one(rows: Subscription[]) {
    if (rows.length !== 1) throw new SubscriptionRequestError('This payment is no longer available. Refresh your workspace and try again.')
    return rows[0]
  }

  function idQuery(id: string) {
    if (!isUuid(id)) throw new SubscriptionRequestError('This payment has an invalid ID. Refresh and try again.')
    return { id: `eq.${id}` }
  }

  return {
    async list(signal) {
      const subscriptions: Subscription[] = []
      let offset = 0
      while (true) {
        const { rows, total } = await request('GET', {
          order: 'created_at.asc,id.asc', limit: String(pageSize), offset: String(offset),
        }, undefined, 'count=exact', signal)
        subscriptions.push(...rows)
        offset += rows.length
        if (rows.length === 0 || (total !== null ? offset >= total : rows.length < pageSize)) return subscriptions
      }
    },
    async save(subscription, existing) {
      const body = toRow(subscription, userId)
      // A stable UUID makes retrying a create safe if the first response was lost.
      const result = existing
        ? await request('PATCH', idQuery(subscription.id), body)
        : await request('POST', { on_conflict: 'id' }, body, 'resolution=merge-duplicates,return=representation')
      return one(result.rows)
    },
    async remove(id) { one((await request('DELETE', idQuery(id))).rows) },
    async markUsed(id, date) { return one((await request('PATCH', idQuery(id), { last_used: date })).rows) },
    async importSubscriptions(subscriptions) {
      if (!subscriptions.length) return
      // Keep any existing cloud edits when importing an older browser copy.
      await request('POST', { on_conflict: 'id' }, subscriptions.map(item => toRow(item, userId)), 'resolution=ignore-duplicates,return=representation')
    },
  }
}
