import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const { createSubscriptionsApi } = await server.ssrLoadModule('/src/lib/subscriptionsApi.ts')
const { createSubscriptionsStore } = await server.ssrLoadModule('/src/lib/subscriptionsStore.ts')
const { localSubscriptionImport } = await server.ssrLoadModule('/src/lib/localSubscriptionImport.ts')
const { subscriptionKeyForUser, subscriptionStorageKey } = await server.ssrLoadModule('/src/lib/storage.ts')
const { isSubscription } = await server.ssrLoadModule('/src/lib/subscriptionValidation.ts')
after(async () => { await server.close() })

const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_fixture' }
const payment = overrides => ({
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'My payment', plan: 'Personal plan',
  category: 'Entertainment', amount: 123.45, cycle: 'Monthly', nextDate: '2026-12-20',
  lastUsed: '2026-12-01', members: 1, paused: false, brand: 'custom', ...overrides,
})
const row = (item = payment(), userId = owner) => ({
  id: item.id, user_id: userId, name: item.name, plan: item.plan, category: item.category,
  amount: item.amount, cycle: item.cycle, next_date: item.nextDate, last_used: item.lastUsed,
  members: item.members, paused: item.paused, brand: item.brand,
})
const response = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), { status, headers })
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
let storage
beforeEach(() => {
  storage = new Map()
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  }
})

function apiFixture(handler) {
  const state = { session: { accessToken: 'test-token', refreshToken: 'test-refresh', expiresAt: Date.now() / 1000 + 3600, user: { id: owner } } }
  const refreshes = []
  const auth = {
    getSnapshot: () => state,
    async refreshSession(force) {
      refreshes.push(Boolean(force))
      if (state.session) {
        state.session.expiresAt = Date.now() / 1000 + 3600
        if (force) state.session.accessToken = 'renewed-token'
      }
    },
  }
  const requests = []
  const api = createSubscriptionsApi(config, auth, owner, async (target, options) => {
    const request = { url: new URL(target), ...options, data: options.body ? JSON.parse(options.body) : undefined }
    requests.push(request)
    return handler(request, state)
  })
  return { api, state, requests, refreshes }
}

function repository(overrides = {}) {
  return {
    list: async () => [], save: async item => item, remove: async () => {},
    markUsed: async (id, date) => payment({ id, lastUsed: date }),
    importSubscriptions: async () => {}, ...overrides,
  }
}

test('loads account-owned database rows with the user token and maps date fields', async () => {
  const f = apiFixture(() => response([row()]))
  assert.deepEqual(await f.api.list(), [payment()])
  assert.equal(f.requests[0].headers.Authorization, 'Bearer test-token')
  assert.equal(f.requests[0].headers.apikey, config.publishableKey)
  assert.equal(f.requests[0].url.searchParams.get('user_id'), `eq.${owner}`)
  assert.equal(f.requests[0].url.pathname, '/rest/v1/subscriptions')
})

test('pagination continues when the server applies a smaller row limit', async () => {
  const ids = ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc']
  const f = apiFixture(request => request.url.searchParams.get('offset') === '0'
    ? response(ids.slice(0, 2).map(id => row(payment({ id }))), 200, { 'Content-Range': '0-1/3' })
    : response([row(payment({ id: ids[2] }))], 200, { 'Content-Range': '2-2/3' }))
  assert.deepEqual((await f.api.list()).map(item => item.id), ids)
  assert.equal(f.requests[1].url.searchParams.get('offset'), '2')
})

test('create is idempotent and only sends allowed fields and the authenticated owner', async () => {
  const records = new Map()
  const f = apiFixture(request => {
    records.set(request.data.id, request.data)
    return response([request.data], 201)
  })
  const item = { ...payment(), user_id: other, created_at: 'forged-value' }
  await f.api.save(item, false)
  await f.api.save(item, false)
  assert.equal(records.size, 1)
  assert.equal(f.requests[0].method, 'POST')
  assert.equal(f.requests[0].data.user_id, owner)
  assert.equal(f.requests[0].data.amount, 123.45)
  assert.equal(f.requests[0].data.next_date, '2026-12-20')
  assert.ok(!('created_at' in f.requests[0].data))
  assert.match(f.requests[0].headers.Prefer, /merge-duplicates/)
})

test('updates, pauses, usage check-ins, and deletes are restricted to an exact ID and owner', async () => {
  const f = apiFixture(request => response([request.method === 'PATCH' ? { ...row(), ...request.data } : row()]))
  await f.api.save(payment({ paused: true }), true)
  assert.equal(f.requests[0].method, 'PATCH')
  assert.equal(f.requests[0].url.searchParams.get('id'), `eq.${payment().id}`)
  assert.equal(f.requests[0].data.paused, true)
  await f.api.markUsed(payment().id, '2026-12-02')
  assert.deepEqual(f.requests[1].data, { last_used: '2026-12-02' })
  await f.api.remove(payment().id)
  assert.equal(f.requests[2].method, 'DELETE')
  for (const request of f.requests) assert.equal(request.url.searchParams.get('user_id'), `eq.${owner}`)
})

test('zero-row mutation responses are failures rather than false success', async () => {
  const f = apiFixture(() => response([]))
  await assert.rejects(f.api.remove(payment().id), /no longer available/)
  await assert.rejects(f.api.save(payment(), true), /no longer available/)
})

test('API rejects anonymous access, other-account records, and an account switch during a request', async () => {
  const anonymous = apiFixture(() => response([]))
  anonymous.state.session = null
  await assert.rejects(anonymous.api.list(), /session has changed or expired/)
  assert.equal(anonymous.requests.length, 0)

  const foreign = apiFixture(() => response([row(payment(), other)]))
  await assert.rejects(foreign.api.list(), /does not belong/)

  const changed = apiFixture((request, state) => {
    state.session.user.id = other
    return response([row()])
  })
  await assert.rejects(changed.api.list(), /session has changed or expired/)
})

test('expired access tokens are renewed and a rejected token is retried once', async () => {
  let count = 0
  const f = apiFixture(() => ++count === 1 ? response({}, 401) : response([row()]))
  f.state.session.expiresAt = 1
  assert.equal((await f.api.list()).length, 1)
  assert.deepEqual(f.refreshes, [false, true])
  assert.equal(f.requests[1].headers.Authorization, 'Bearer renewed-token')
})

test('missing tables, RLS rejection, malformed data, and network failures are readable errors', async () => {
  const missing = apiFixture(() => response({ code: 'PGRST205' }, 404))
  await assert.rejects(missing.api.list(), /storage is not ready/)
  const denied = apiFixture(() => response({}, 403))
  await assert.rejects(denied.api.save(payment(), false), /permission/)
  const invalid = apiFixture(() => response([row(payment({ amount: -1 }))]))
  await assert.rejects(invalid.api.list(), /invalid details/)
  const offline = apiFixture(() => { throw new Error('Offline') })
  await assert.rejects(offline.api.list(), /Check your connection/)
})

test('invalid input and example IDs cannot be sent to the database', async () => {
  const f = apiFixture(() => response([]))
  await assert.rejects(f.api.save(payment({ id: 'netflix' }), false), /invalid/)
  await assert.rejects(f.api.save(payment({ nextDate: '2026-02-31' }), false), /invalid/)
  await assert.rejects(f.api.save(payment({ amount: 0.001 }), false), /invalid/)
  assert.equal(f.requests.length, 0)
  assert.equal(isSubscription(payment({ members: 21 })), false)
})

test('initial loading does not claim to be a loaded empty workspace and blocks premature writes', async () => {
  const pending = deferred()
  const store = createSubscriptionsStore(repository({ list: () => pending.promise }))
  const loading = store.load()
  assert.equal(store.getSnapshot().hasLoaded, false)
  assert.equal(store.getSnapshot().loading, true)
  await assert.rejects(store.saveSubscription(payment()), /load your saved payments/)
  pending.resolve([payment()])
  await loading
  assert.equal(store.getSnapshot().hasLoaded, true)
  assert.deepEqual(store.getSnapshot().subscriptions, [payment()])
})

test('initial load failures show an error, preserve data on refresh failure, and permit retry', async () => {
  let fail = true
  const store = createSubscriptionsStore(repository({ list: async () => {
    if (fail) throw new Error('Offline')
    return [payment()]
  } }))
  await store.load()
  assert.equal(store.getSnapshot().hasLoaded, false)
  assert.equal(store.getSnapshot().error, 'Offline')
  fail = false
  await store.load()
  assert.equal(store.getSnapshot().hasLoaded, true)
  fail = true
  await store.load()
  assert.deepEqual(store.getSnapshot().subscriptions, [payment()])
  assert.equal(store.getSnapshot().error, 'Offline')
})

test('failed saves and deletes retain confirmed records and propagate errors to the form', async () => {
  const store = createSubscriptionsStore(repository({
    list: async () => [payment()],
    save: async () => { throw new Error('Save failed') },
    remove: async () => { throw new Error('Delete failed') },
  }))
  await store.load()
  await assert.rejects(store.saveSubscription(payment({ amount: 500 })), /Save failed/)
  assert.equal(store.getSnapshot().subscriptions[0].amount, 123.45)
  await assert.rejects(store.deleteSubscription(payment().id), /Delete failed/)
  assert.equal(store.getSnapshot().subscriptions.length, 1)
  assert.equal(store.getSnapshot().saving, false)
})

test('mutation state changes only after server confirmation and concurrent writes are rejected', async () => {
  const pending = deferred()
  const store = createSubscriptionsStore(repository({ list: async () => [payment()], save: () => pending.promise }))
  await store.load()
  const save = store.saveSubscription(payment({ amount: 500 }))
  assert.equal(store.getSnapshot().saving, true)
  assert.equal(store.getSnapshot().subscriptions[0].amount, 123.45)
  await assert.rejects(store.deleteSubscription(payment().id), /Another change/)
  pending.resolve(payment({ amount: 500 }))
  await save
  assert.equal(store.getSnapshot().subscriptions[0].amount, 500)
  assert.equal(store.getSnapshot().saving, false)
})

test('a stale background load cannot overwrite a newly saved subscription', async () => {
  const pending = deferred()
  let loads = 0
  const store = createSubscriptionsStore(repository({ list: async () => ++loads === 1 ? [payment()] : pending.promise }))
  await store.load()
  const refresh = store.load()
  await store.saveSubscription(payment({ amount: 999 }))
  pending.resolve([payment()])
  await refresh
  assert.equal(store.getSnapshot().subscriptions[0].amount, 999)
})

test('an aborted mount load can be restarted without publishing stale data', async () => {
  const pending = deferred()
  let calls = 0
  const store = createSubscriptionsStore(repository({ list: () => ++calls === 1 ? pending.promise : Promise.resolve([payment({ amount: 400 })]) }))
  const controller = new AbortController()
  const first = store.load(controller.signal)
  controller.abort()
  await store.load()
  pending.resolve([payment({ amount: 200 })])
  await first
  assert.equal(store.getSnapshot().subscriptions[0].amount, 400)
  assert.equal(store.getSnapshot().loading, false)
  assert.equal(store.getSnapshot().error, null)
})

test('demo edits never call the API, including when demo is emptied', async () => {
  let calls = 0
  const store = createSubscriptionsStore(repository({ list: async () => { calls++; return [payment()] }, save: async () => { calls++; throw new Error('Unexpected call') } }))
  await store.load()
  store.startDemo()
  const original = store.getSnapshot().subscriptions[0]
  await store.saveSubscription({ ...original, amount: 500 })
  await store.markSubscriptionUsed(original)
  for (const item of [...store.getSnapshot().subscriptions]) await store.deleteSubscription(item.id)
  assert.equal(store.getSnapshot().isDemo, true)
  assert.equal(store.getSnapshot().subscriptions.length, 0)
  await store.saveSubscription(payment())
  assert.equal(calls, 1)
  store.exitDemo()
  assert.deepEqual(store.getSnapshot().subscriptions, [payment()])
})

test('a cloud save finishing during demo updates only the personal workspace', async () => {
  const pending = deferred()
  const store = createSubscriptionsStore(repository({ list: async () => [], save: () => pending.promise }))
  await store.load()
  const save = store.saveSubscription(payment())
  store.startDemo()
  const demoIds = store.getSnapshot().subscriptions.map(item => item.id)
  pending.resolve(payment())
  await save
  assert.deepEqual(store.getSnapshot().subscriptions.map(item => item.id), demoIds)
  store.exitDemo()
  assert.deepEqual(store.getSnapshot().subscriptions, [payment()])
})

test('account-scoped browser import preserves backups and assigns stable IDs before uploading', () => {
  const original = payment({ id: 'legacy-record' })
  storage.set(subscriptionKeyForUser(owner), JSON.stringify([original]))
  storage.set(subscriptionStorageKey, JSON.stringify([payment({ name: 'Unowned payment' })]))
  const migration = localSubscriptionImport(owner)
  const first = migration.prepare()
  assert.notEqual(first[0].id, original.id)
  assert.deepEqual(migration.prepare(), first)
  assert.deepEqual(localSubscriptionImport(other).load(), [])
  migration.complete()
  assert.deepEqual(migration.load(), [])
  assert.equal(JSON.parse(storage.get(subscriptionKeyForUser(owner)))[0].id, original.id)
})

test('browser import only finishes after cloud confirmation and retrying does not duplicate payments', async () => {
  const records = new Map()
  const original = payment({ amount: 300 })
  storage.set(subscriptionKeyForUser(owner), JSON.stringify([original]))
  let failRead = false
  const repo = repository({
    list: async () => {
      if (failRead) throw new Error('Lost response')
      return [...records.values()]
    },
    importSubscriptions: async items => { for (const item of items) if (!records.has(item.id)) records.set(item.id, item) },
  })
  const migration = localSubscriptionImport(owner)
  const store = createSubscriptionsStore(repo, { migration })
  await store.load()
  failRead = true
  await assert.rejects(store.importLocalSubscriptions(), /Lost response/)
  assert.equal(migration.load().length, 1)
  failRead = false
  await store.importLocalSubscriptions()
  assert.equal(records.size, 1)
  assert.equal(store.getSnapshot().pendingImportCount, 0)
  assert.equal(store.getSnapshot().subscriptions[0].amount, 300)
})

test('importing an old browser copy keeps newer cloud edits', async () => {
  const f = apiFixture(request => {
    assert.match(request.headers.Prefer, /ignore-duplicates/)
    return response([])
  })
  await f.api.importSubscriptions([payment()])
  assert.equal(f.requests[0].data[0].user_id, owner)
  assert.equal(f.requests[0].url.searchParams.get('on_conflict'), 'id')
})
