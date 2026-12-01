import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const server = await createServer({ configFile: false, envDir: false, plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const { nextBillingCycle } = await server.ssrLoadModule('/src/lib/billing.ts')
const { createSubscriptionsStore } = await server.ssrLoadModule('/src/lib/subscriptionsStore.ts')
const { createSubscriptionsApi } = await server.ssrLoadModule('/src/lib/subscriptionsApi.ts')
const { PaymentHistory } = await server.ssrLoadModule('/src/components/subscriptions/PaymentHistory.tsx')
const { SubscriptionRow } = await server.ssrLoadModule('/src/components/subscriptions/SubscriptionRow.tsx')
after(async () => { await server.close() })

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const owner = '11111111-1111-4111-8111-111111111111'
const item = overrides => ({ id, name: 'Monthly payment', plan: 'Personal plan', category: 'Entertainment', amount: 2490, cycle: 'Monthly', nextDate: '2027-01-31', lastUsed: '2026-12-01', members: 1, paused: false, brand: 'custom', ...overrides })
const record = (subscription, schedule) => ({ id: crypto.randomUUID(), subscriptionId: subscription.id, amount: subscription.amount, currency: 'LKR', cycle: subscription.cycle, dueDate: subscription.nextDate, paidOn: '2026-12-01', ...schedule, createdAt: new Date().toISOString() })
const row = subscription => ({ id: subscription.id, user_id: owner, name: subscription.name, plan: subscription.plan, category: subscription.category, amount: subscription.amount, cycle: subscription.cycle, next_date: subscription.nextDate, last_used: subscription.lastUsed, members: subscription.members, paused: subscription.paused, brand: subscription.brand })

function apiFixture(handler) {
  const requests = []
  const auth = { getSnapshot: () => ({ session: { user: { id: owner }, expiresAt: Date.now() / 1000 + 3600, accessToken: 'fixture-token' } }), refreshSession: async () => {} }
  const api = createSubscriptionsApi({ url: 'https://example.supabase.co', publishableKey: 'sb_publishable_fixture' }, auth, owner, async (url, options) => {
    const request = { url: new URL(url), ...options, data: options.body ? JSON.parse(options.body) : undefined }
    requests.push(request)
    return handler(request)
  })
  return { api, requests }
}
const response = (data, status = 200) => new Response(JSON.stringify(data), { status })
const repo = overrides => ({ list: async () => [], save: async value => value, remove: async () => {}, markUsed: async () => item(), importSubscriptions: async () => {}, markPaid: async value => ({ ...value, nextDate: '2027-02-28' }), paymentHistory: async () => [], ...overrides })

test('monthly payments preserve their billing day across short months', () => {
  for (const day of [29, 30, 31]) {
    const subscription = item({ nextDate: `2027-01-${day}` })
    const february = nextBillingCycle(subscription)
    assert.equal(february.nextDate, '2027-02-28')
    const march = nextBillingCycle({ ...subscription, nextDate: february.nextDate }, [record(subscription, february)])
    assert.equal(march.nextDate, `2027-03-${day}`)
  }
})

test('yearly leap-day payments return to February 29 in the next leap year', () => {
  let subscription = item({ cycle: 'Yearly', nextDate: '2024-02-29' })
  const history = []
  for (const date of ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']) {
    const next = nextBillingCycle(subscription, history)
    assert.equal(next.nextDate, date)
    history.unshift(record(subscription, next))
    subscription = { ...subscription, nextDate: next.nextDate }
  }
})

test('year boundaries and supported-date limits are handled without rollover', () => {
  assert.equal(nextBillingCycle(item({ nextDate: '2026-12-31' })).nextDate, '2027-01-31')
  assert.equal(nextBillingCycle(item({ cycle: 'Yearly', nextDate: '2026-12-05' })).nextDate, '2027-12-05')
  assert.equal(nextBillingCycle(item({ nextDate: '0001-01-31' })).nextDate, '0001-02-28')
  assert.throws(() => nextBillingCycle(item({ nextDate: '9999-12-31' })), /supported range/)
  assert.throws(() => nextBillingCycle(item({ nextDate: '2027-02-31' })), /invalid/)
})

test('manual date and cycle changes start a fresh schedule and unrelated history is ignored', () => {
  const january = item()
  const next = nextBillingCycle(january)
  const history = [record(january, next)]
  assert.equal(nextBillingCycle(item({ nextDate: '2027-03-10' }), history).nextDate, '2027-04-10')
  assert.equal(nextBillingCycle(item({ nextDate: '2027-02-28', cycle: 'Yearly' }), history).nextDate, '2028-02-28')
  assert.equal(nextBillingCycle(item({ nextDate: '2027-02-28' }), history.map(value => ({ ...value, subscriptionId: 'another-subscription' }))).nextDate, '2027-03-28')
})

test('overdue and early payments advance from the scheduled date one period at a time', () => {
  assert.equal(nextBillingCycle(item({ nextDate: '2020-01-05' })).nextDate, '2020-02-05')
  assert.equal(nextBillingCycle(item({ nextDate: '2030-06-05' })).nextDate, '2030-07-05')
})

test('mark as paid calls only the atomic RPC using the displayed period as its concurrency guard', async () => {
  const f = apiFixture(() => response([row(item({ nextDate: '2027-02-28' }))]))
  const result = await f.api.markPaid(item())
  assert.equal(f.requests.length, 1)
  assert.equal(f.requests[0].url.pathname, '/rest/v1/rpc/mark_subscription_paid')
  assert.equal(f.requests[0].method, 'POST')
  assert.deepEqual(f.requests[0].data, { p_subscription_id: id, p_due_date: '2027-01-31', p_cycle: 'Monthly' })
  assert.equal(result.nextDate, '2027-02-28')
  assert.equal(result.lastUsed, '2026-12-01')
})

test('history queries and returned records are restricted to the owner and selected subscription', async () => {
  const payment = record(item(), nextBillingCycle(item()))
  const dbRecord = { id: payment.id, user_id: owner, subscription_id: id, amount: payment.amount, currency: 'LKR', cycle: payment.cycle, due_date: payment.dueDate, paid_on: payment.paidOn, next_date: payment.nextDate, billing_day: payment.billingDay, billing_month: payment.billingMonth, created_at: payment.createdAt }
  const f = apiFixture(() => response([dbRecord]))
  assert.deepEqual(await f.api.paymentHistory(id), [payment])
  assert.equal(f.requests[0].url.searchParams.get('user_id'), `eq.${owner}`)
  assert.equal(f.requests[0].url.searchParams.get('subscription_id'), `eq.${id}`)
  const wrongOwner = apiFixture(() => response([{ ...dbRecord, user_id: 'another-user' }]))
  await assert.rejects(wrongOwner.api.paymentHistory(id), /does not belong/)
})

test('missing RPC, stale periods, already recorded periods, and paused plans give actionable errors', async () => {
  for (const [code, message] of [['PGRST202', /database update/], ['ST001', /billing date or cycle changed/], ['ST002', /already recorded/], ['ST003', /Resume/]]) {
    const f = apiFixture(() => response({ code }, 400))
    await assert.rejects(f.api.markPaid(item()), message)
  }
})

test('failed or pending payment recording never advances the displayed date', async () => {
  let release
  const pending = new Promise(resolve => { release = resolve })
  const store = createSubscriptionsStore(repo({ list: async () => [item()], markPaid: () => pending }))
  await store.load()
  const action = store.markSubscriptionPaid(item())
  assert.equal(store.getSnapshot().saving, true)
  assert.equal(store.getSnapshot().subscriptions[0].nextDate, '2027-01-31')
  release(item({ nextDate: '2027-02-28' }))
  await action
  assert.equal(store.getSnapshot().subscriptions[0].nextDate, '2027-02-28')

  const failing = createSubscriptionsStore(repo({ list: async () => [item()], markPaid: async () => { throw new Error('Transaction failed') } }))
  await failing.load()
  await assert.rejects(failing.markSubscriptionPaid(item()), /Transaction failed/)
  assert.equal(failing.getSnapshot().subscriptions[0].nextDate, '2027-01-31')
  assert.equal(failing.getSnapshot().saving, false)
})

test('demo payments keep history and month anchors in memory and a retry records a period only once', async () => {
  let calls = 0
  const store = createSubscriptionsStore(repo({ list: async () => [item()], markPaid: async () => { calls++; throw new Error('Unexpected API call') }, paymentHistory: async () => { calls++; return [] } }))
  await store.load()
  store.startDemo()
  await store.saveSubscription(item())
  const february = await store.markSubscriptionPaid(item())
  assert.equal(february.nextDate, '2027-02-28')
  await store.markSubscriptionPaid(item())
  assert.equal((await store.paymentHistory(id)).length, 1)
  const march = await store.markSubscriptionPaid(february)
  assert.equal(march.nextDate, '2027-03-31')
  assert.equal((await store.paymentHistory(id)).length, 2)
  assert.equal(calls, 0)
  store.exitDemo()
  assert.deepEqual(store.getSnapshot().subscriptions, [item()])
  store.startDemo()
  assert.deepEqual(await store.paymentHistory(id), [])
})

test('paused and changed demo periods are rejected without a payment record', async () => {
  const store = createSubscriptionsStore(undefined, { demoOnly: true })
  await store.saveSubscription(item({ paused: true }))
  await assert.rejects(store.markSubscriptionPaid(item()), /Resume/)
  await store.saveSubscription(item({ nextDate: '2027-02-05' }))
  await assert.rejects(store.markSubscriptionPaid(item()), /billing date or cycle changed/)
  assert.deepEqual(await store.paymentHistory(id), [])
})

test('payment history and paid action render independently of usage check-ins', () => {
  const payment = record(item(), nextBillingCycle(item()))
  const history = renderToStaticMarkup(createElement(PaymentHistory, { history: [payment], loading: false, error: '', retry() {} }))
  assert.match(history, /Rs\. 2,490/)
  assert.match(history, /Bill due 31 Jan 2027/)
  const props = { item: item(), showShares: false, onSelect() {}, onMarkPaid() {} }
  const active = renderToStaticMarkup(createElement(SubscriptionRow, props))
  assert.match(active, /Mark as paid/)
  const paused = renderToStaticMarkup(createElement(SubscriptionRow, { ...props, item: item({ paused: true }) }))
  assert.doesNotMatch(paused, /Mark as paid/)
})
