import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const server = await createServer({
  configFile: false,
  envDir: false,
  plugins: [react()],
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const { loadSubscriptions, subscriptionStorageKey, legacySubscriptionStorageKey } =
  await server.ssrLoadModule('/src/lib/storage.ts')
const { createDemoSubscriptions } = await server.ssrLoadModule('/src/data/demoSubscriptions.ts')
const { createSubscriptionsStore } = await server.ssrLoadModule('/src/lib/subscriptionsStore.ts')
const { getSubscriptionSummary } = await server.ssrLoadModule('/src/lib/subscriptions.ts')
const { WorkspacePage } = await server.ssrLoadModule('/src/pages/WorkspacePage.tsx')
let storage

beforeEach(() => {
  storage = new Map()
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }
})
after(async () => { await server.close() })

function personalSubscription() {
  return { ...createDemoSubscriptions()[0], id: 'my-payment', name: 'My subscription', amount: 123.45 }
}

test('a new workspace starts empty with zero totals', () => {
  const subscriptions = loadSubscriptions()
  assert.deepEqual(subscriptions, [])
  const summary = getSubscriptionSummary(subscriptions)
  assert.equal(summary.total, 0)
  assert.equal(summary.monthly, 0)
  assert.equal(summary.active.length, 0)
  assert.equal(summary.shared.length, 0)
  assert.equal(summary.unused, undefined)
})

test('invalid or unavailable storage never loads examples', () => {
  for (const value of ['{broken', '{}', '[{"id":"invalid"}]', 'null']) {
    storage.set(subscriptionStorageKey, value)
    assert.deepEqual(loadSubscriptions(), [])
  }
  globalThis.localStorage.getItem = () => { throw new Error('Blocked') }
  assert.deepEqual(loadSubscriptions(), [])
})

test('valid personal subscriptions and deliberately empty workspaces are restored', () => {
  const personal = personalSubscription()
  storage.set(subscriptionStorageKey, JSON.stringify([personal]))
  assert.deepEqual(loadSubscriptions(), [personal])

  storage.set(subscriptionStorageKey, '[]')
  storage.set(legacySubscriptionStorageKey, JSON.stringify([personal]))
  assert.deepEqual(loadSubscriptions(), [])
})

test('migration removes untouched legacy examples and retains the original backup', () => {
  const examples = createDemoSubscriptions(new Date(2026, 3, 30, 12))
  const original = JSON.stringify(examples)
  storage.set(legacySubscriptionStorageKey, original)
  assert.deepEqual(loadSubscriptions(), [])
  assert.equal(storage.get(legacySubscriptionStorageKey), original)
})

test('migration preserves user-created and customized legacy subscriptions', () => {
  const examples = createDemoSubscriptions()
  const edited = { ...examples[0], amount: 3000 }
  const markedUsed = { ...examples[4], lastUsed: examples[1].lastUsed }
  const personal = personalSubscription()
  storage.set(legacySubscriptionStorageKey, JSON.stringify([edited, ...examples.slice(1, 4), markedUsed, ...examples.slice(5), personal]))
  assert.deepEqual(loadSubscriptions(), [edited, markedUsed, personal])
})

test('demo starts only on request with the example subscriptions', () => {
  const store = createSubscriptionsStore()
  assert.deepEqual(store.getSnapshot().subscriptions, [])
  assert.equal(store.getSnapshot().isDemo, false)
  store.startDemo()
  assert.equal(store.getSnapshot().subscriptions.length, 7)
  assert.equal(getSubscriptionSummary(store.getSnapshot().subscriptions).total, 18420)
  store.exitDemo()
  assert.deepEqual(store.getSnapshot().subscriptions, [])
})

test('the initial interface offers adding a first subscription and optional demo without fake data', () => {
  const html = renderToStaticMarkup(createElement(WorkspacePage))
  assert.match(html, /Add your first subscription/)
  assert.match(html, /Explore demo/)
  assert.match(html, /0 upcoming payments/)
  assert.match(html, /No active plans yet/)
  assert.match(html, /No shared plans yet/)
  assert.doesNotMatch(html, /class="subscription-name"/)
  assert.doesNotMatch(html, /Netflix|Spotify|Still making the most|Your subscriptions are getting some love/)
  assert.doesNotMatch(html, /people-avatars|class="sparkline"|demo-banner/)
})
