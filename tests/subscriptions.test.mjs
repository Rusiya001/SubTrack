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
const { subscriptionWorkspaceReducer: reduce } = await server.ssrLoadModule('/src/lib/subscriptionWorkspace.ts')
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
  const initial = { personal: [], demo: null }
  const demo = reduce(initial, { type: 'start-demo', subscriptions: createDemoSubscriptions() })
  assert.equal(demo.demo.length, 7)
  assert.equal(getSubscriptionSummary(demo.demo).total, 18420)
  assert.deepEqual(initial, { personal: [], demo: null })
})

test('adding, editing, deleting, and marking usage in demo leave personal records unchanged', () => {
  const personal = [personalSubscription()]
  const snapshot = JSON.stringify(personal)
  let state = reduce({ personal, demo: null }, { type: 'start-demo', subscriptions: createDemoSubscriptions() })
  state = reduce(state, { type: 'save', subscription: { ...state.demo[0], amount: 999 } })
  state = reduce(state, { type: 'save', subscription: { ...personal[0], id: 'demo-added' } })
  state = reduce(state, { type: 'delete', id: 'spotify' })
  state = reduce(state, { type: 'mark-used', id: 'gym', date: '2026-12-01' })
  assert.equal(state.demo.find(item => item.id === 'netflix').amount, 999)
  assert.ok(state.demo.some(item => item.id === 'demo-added'))
  assert.ok(!state.demo.some(item => item.id === 'spotify'))
  assert.equal(state.demo.find(item => item.id === 'gym').lastUsed, '2026-12-01')
  assert.strictEqual(state.personal, personal)
  assert.equal(JSON.stringify(personal), snapshot)

  state = reduce(state, { type: 'exit-demo' })
  assert.equal(state.demo, null)
  assert.deepEqual(state.personal, personal)
})

test('an emptied demo remains demo until exit, and entering again resets the examples', () => {
  let state = { personal: [personalSubscription()], demo: [] }
  state = reduce(state, { type: 'save', subscription: { ...personalSubscription(), id: 'temporary' } })
  assert.equal(state.demo.length, 1)
  assert.equal(state.personal.length, 1)
  state = reduce(state, { type: 'start-demo', subscriptions: createDemoSubscriptions() })
  assert.equal(state.demo.length, 7)
  assert.ok(!state.demo.some(item => item.id === 'temporary'))
})

test('real workspace actions update personal records and survive storage reload', () => {
  const personal = personalSubscription()
  let state = reduce({ personal: [], demo: null }, { type: 'save', subscription: personal })
  state = reduce(state, { type: 'mark-used', id: personal.id, date: '2026-12-01' })
  storage.set(subscriptionStorageKey, JSON.stringify(state.personal))
  assert.deepEqual(loadSubscriptions(), state.personal)
  state = reduce(state, { type: 'delete', id: personal.id })
  assert.deepEqual(state.personal, [])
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
