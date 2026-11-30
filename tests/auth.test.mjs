import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const server = await createServer({ configFile: false, envDir: false, plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const { createAuthClient } = await server.ssrLoadModule('/src/lib/authClient.ts')
const { readAuthConfig } = await server.ssrLoadModule('/src/lib/authConfig.ts')
const { validateAuthForm } = await server.ssrLoadModule('/src/lib/authValidation.ts')
const { authModeFromUrl } = await server.ssrLoadModule('/src/lib/authRoutes.ts')
const { AuthPage } = await server.ssrLoadModule('/src/pages/AuthPage.tsx')
const { default: App } = await server.ssrLoadModule('/src/App.tsx')
const { WorkspacePage } = await server.ssrLoadModule('/src/pages/WorkspacePage.tsx')
const { subscriptionKeyForUser, loadSubscriptions, subscriptionStorageKey } = await server.ssrLoadModule('/src/lib/storage.ts')
const { createDemoSubscriptions } = await server.ssrLoadModule('/src/data/demoSubscriptions.ts')
after(async () => { await server.close() })

const config = { url: 'https://project.supabase.co', publishableKey: 'sb_publishable_test-only-fixture' }
const user = { id: 'user-a', email: 'person@example.com', user_metadata: { full_name: 'Test Person' } }
const tokens = overrides => ({ access_token: 'test-access-token', refresh_token: 'test-refresh-token', expires_in: 3600, user, ...overrides })
const response = (data, status = 200) => new Response(status === 204 ? null : JSON.stringify(data), { status })

function fixture(handler, initialUrl = 'http://localhost:5173/') {
  const values = new Map()
  const requests = []
  let url = initialUrl
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  const client = createAuthClient(config, {
    storage,
    getUrl: () => url,
    replaceUrl: value => { url = value },
    fetch: async (target, options) => {
      const request = { url: new URL(target), ...options, data: options.body ? JSON.parse(options.body) : undefined }
      requests.push(request)
      return handler(request)
    },
  })
  return { client, values, requests, storage, getUrl: () => url }
}

test('configuration accepts a public project key and rejects missing or secret credentials', () => {
  assert.deepEqual(readAuthConfig({ VITE_SUPABASE_URL: config.url, VITE_SUPABASE_PUBLISHABLE_KEY: config.publishableKey }), config)
  for (const key of ['', 'sb_secret_never-expose', 'service_role']) {
    assert.equal(readAuthConfig({ VITE_SUPABASE_URL: config.url, VITE_SUPABASE_PUBLISHABLE_KEY: key }), null)
  }
  assert.equal(readAuthConfig({}), null)
  assert.equal(readAuthConfig({ VITE_SUPABASE_URL: 'http://remote.example.com', VITE_SUPABASE_PUBLISHABLE_KEY: config.publishableKey }), null)
})

test('sign-up uses the confirmation redirect and never creates a session before confirmation', async () => {
  const f = fixture(() => response(user))
  await f.client.initialize()
  const signedIn = await f.client.signUp(' Test Person ', ' person@example.com ', 'fixture-password')
  assert.equal(signedIn, false)
  assert.equal(f.client.getSnapshot().session, null)
  assert.equal(f.requests[0].url.pathname, '/auth/v1/signup')
  assert.equal(f.requests[0].url.searchParams.get('redirect_to'), 'http://localhost:5173/')
  assert.deepEqual(f.requests[0].data.data, { full_name: 'Test Person' })
  assert.equal(f.requests[0].headers.apikey, config.publishableKey)
  assert.equal(f.values.size, 0)
})

test('sign-in stores the provider session without storing passwords', async () => {
  const f = fixture(() => response(tokens()))
  await f.client.initialize()
  await f.client.signIn(' person@example.com ', 'fixture-password')
  assert.equal(f.requests[0].url.searchParams.get('grant_type'), 'password')
  assert.equal(f.requests[0].data.email, 'person@example.com')
  assert.equal(f.client.getSnapshot().session.user.id, user.id)
  const saved = f.values.get(f.client.storageKey)
  assert.doesNotMatch(saved, /fixture-password|"password"/)
  assert.equal(JSON.parse(saved).user.name, 'Test Person')
})

test('a returning session is verified against the account service before the workspace opens', async () => {
  const f = fixture(request => request.url.pathname.endsWith('/user') ? response(user) : response(tokens()))
  await f.client.signIn(user.email, 'fixture-password')
  const restored = createAuthClient(config, { storage: f.storage, getUrl: f.getUrl, fetch: async (url, options) => {
    assert.equal(new URL(url).pathname, '/auth/v1/user')
    assert.equal(options.headers.Authorization, 'Bearer test-access-token')
    return response(user)
  } })
  assert.equal(restored.getSnapshot().loading, true)
  await restored.initialize()
  assert.equal(restored.getSnapshot().loading, false)
  assert.equal(restored.getSnapshot().session.user.id, user.id)
})

test('invalid credentials and rate limits produce actionable errors without opening a session', async () => {
  const invalid = fixture(() => response({ error_code: 'invalid_credentials' }, 400))
  await assert.rejects(invalid.client.signIn(user.email, 'bad'), /don’t match/)
  assert.equal(invalid.client.getSnapshot().session, null)
  const limited = fixture(() => response({}, 429))
  await assert.rejects(limited.client.requestPasswordReset(user.email), /Too many attempts/)
})

test('password recovery requests point back to the reset screen', async () => {
  const f = fixture(() => response({}))
  await f.client.requestPasswordReset(' person@example.com ')
  assert.equal(f.requests[0].url.pathname, '/auth/v1/recover')
  assert.equal(f.requests[0].url.searchParams.get('redirect_to'), 'http://localhost:5173/?auth=reset')
  assert.deepEqual(f.requests[0].data, { email: 'person@example.com' })
})

test('expired stored sessions renew before restoration and invalid refresh tokens clear access', async () => {
  const f = fixture(() => response(tokens()))
  const expired = {
    accessToken: 'expired-access', refreshToken: 'old-refresh', expiresAt: 1,
    user: { id: user.id, email: user.email, name: 'Test Person' },
  }
  f.values.set(f.client.storageKey, JSON.stringify(expired))
  await f.client.initialize()
  assert.equal(f.requests[0].url.searchParams.get('grant_type'), 'refresh_token')
  assert.equal(f.client.getSnapshot().session.accessToken, 'test-access-token')

  const invalid = fixture(() => response({ error_code: 'refresh_token_not_found' }, 400))
  invalid.values.set(invalid.client.storageKey, JSON.stringify(expired))
  await invalid.client.initialize()
  assert.equal(invalid.client.getSnapshot().session, null)
  assert.equal(invalid.values.has(invalid.client.storageKey), false)
  assert.match(invalid.client.getSnapshot().error, /sign in again/)
})

test('email callback errors in the query string are shown and removed from the URL', async () => {
  const f = fixture(() => { throw new Error('No request expected') }, 'http://localhost:5173/?error=access_denied&error_code=otp_expired&error_description=expired')
  await f.client.initialize()
  assert.equal(f.client.getSnapshot().session, null)
  assert.match(f.client.getSnapshot().error, /expired or is invalid/)
  assert.equal(new URL(f.getUrl()).search, '')
})

test('unconfigured accounts cannot create a pretend session or send network requests', async () => {
  const client = createAuthClient(null, { storage: null, fetch: () => { throw new Error('No network call expected') } })
  await client.initialize()
  await assert.rejects(client.signIn(user.email, 'fixture-password'), /isn’t connected/)
  assert.equal(client.configured, false)
  assert.equal(client.getSnapshot().session, null)
})

test('a recovery callback is validated and tokens are removed from the address before password entry', async () => {
  const f = fixture(() => response(user), 'http://localhost:5173/?auth=reset#access_token=callback-access&refresh_token=callback-refresh&type=recovery&expires_in=3600')
  await f.client.initialize()
  assert.equal(f.client.getSnapshot().recovery, true)
  assert.equal(f.client.getSnapshot().session.user.id, user.id)
  assert.equal(f.requests[0].headers.Authorization, 'Bearer callback-access')
  assert.equal(new URL(f.getUrl()).hash, '')
  assert.equal(new URL(f.getUrl()).searchParams.get('auth'), 'reset')
  await f.client.updatePassword('new-fixture-password')
  const update = f.requests.at(-1)
  assert.equal(update.method, 'PUT')
  assert.deepEqual(update.data, { password: 'new-fixture-password' })
  assert.equal(f.client.getSnapshot().recovery, false)
  assert.equal(new URL(f.getUrl()).searchParams.get('auth'), null)
  assert.doesNotMatch(f.values.get(f.client.storageKey), /new-fixture-password/)
})

test('expired or forged recovery links do not create a session or allow a password change', async () => {
  const expired = fixture(() => { throw new Error('No network call expected') }, 'http://localhost:5173/?auth=reset#error=access_denied&error_code=otp_expired')
  await expired.client.initialize()
  assert.equal(expired.client.getSnapshot().session, null)
  assert.match(expired.client.getSnapshot().error, /expired or is invalid/)
  assert.equal(new URL(expired.getUrl()).hash, '')

  const forged = fixture(() => response({ error_code: 'bad_jwt' }, 401), 'http://localhost:5173/?auth=reset#access_token=forged&refresh_token=forged&type=recovery')
  await forged.client.initialize()
  assert.equal(forged.client.getSnapshot().session, null)
  await assert.rejects(forged.client.updatePassword('new-fixture-password'), /expired/)
})

test('concurrent renewal uses one request and rotates stored tokens', async () => {
  const f = fixture(request => response(request.url.searchParams.get('grant_type') === 'password'
    ? tokens({ expires_in: 1 }) : tokens({ access_token: 'rotated-access', refresh_token: 'rotated-refresh' })))
  await f.client.signIn(user.email, 'fixture-password')
  await Promise.all([f.client.refreshSession(), f.client.refreshSession()])
  assert.equal(f.requests.filter(request => request.url.searchParams.get('grant_type') === 'refresh_token').length, 1)
  assert.equal(f.client.getSnapshot().session.refreshToken, 'rotated-refresh')
  assert.equal(JSON.parse(f.values.get(f.client.storageKey)).accessToken, 'rotated-access')
})

test('a rejected access token can force renewal before its stored expiry', async () => {
  const f = fixture(request => response(request.url.searchParams.get('grant_type') === 'password'
    ? tokens() : tokens({ access_token: 'renewed-early', refresh_token: 'renewed-refresh' })))
  await f.client.signIn(user.email, 'fixture-password')
  await f.client.refreshSession(true)
  assert.equal(f.requests.at(-1).url.searchParams.get('grant_type'), 'refresh_token')
  assert.equal(f.client.getSnapshot().session.accessToken, 'renewed-early')
})

test('sign-out clears this device immediately and a late refresh cannot sign the user back in', async () => {
  let release
  const f = fixture(request => {
    if (request.url.searchParams.get('grant_type') === 'password') return response(tokens({ expires_in: 1 }))
    if (request.url.searchParams.get('grant_type') === 'refresh_token') return new Promise(resolve => { release = () => resolve(response(tokens())) })
    return response(null, 204)
  })
  await f.client.signIn(user.email, 'fixture-password')
  const pending = f.client.refreshSession()
  await new Promise(resolve => setImmediate(resolve))
  await f.client.signOut()
  assert.equal(f.client.getSnapshot().session, null)
  assert.equal(f.values.has(f.client.storageKey), false)
  release()
  await pending
  assert.equal(f.client.getSnapshot().session, null)
  assert.equal(f.values.has(f.client.storageKey), false)
  assert.equal(f.requests.at(-1).url.searchParams.get('scope'), 'local')
})

test('network failure does not prevent local sign-out', async () => {
  const f = fixture(request => {
    if (request.url.pathname.endsWith('/logout')) throw new Error('Offline')
    return response(tokens())
  })
  await f.client.signIn(user.email, 'fixture-password')
  await f.client.signOut()
  assert.equal(f.client.getSnapshot().session, null)
  assert.equal(f.values.size, 0)
})

test('password validation checks new passwords but does not reject existing shorter sign-in passwords', () => {
  assert.match(validateAuthForm('sign-up', 'short', 'short'), /at least 8/)
  assert.match(validateAuthForm('reset-password', 'long-password', 'different'), /don’t match/)
  assert.equal(validateAuthForm('sign-up', 'long-password', 'long-password'), null)
  assert.equal(validateAuthForm('sign-in', 'short', ''), null)
})

test('account routing accepts only the supported auth screens', () => {
  assert.equal(authModeFromUrl('https://example.com/?auth=signup'), 'sign-up')
  assert.equal(authModeFromUrl('https://example.com/?auth=reset'), 'reset-password')
  assert.equal(authModeFromUrl('https://example.com/?auth=__proto__'), 'sign-in')
  assert.equal(authModeFromUrl('https://example.com/?auth=unknown'), 'sign-in')
})

test('initial application shows account entry rather than exposing the workspace', () => {
  const html = renderToStaticMarkup(createElement(App))
  assert.match(html, /Create an account/)
  assert.match(html, /Forgot password/)
  assert.match(html, /Explore demo/)
  assert.match(html, /Account access is being set up/)
  assert.doesNotMatch(html, /class="app-shell"|NEXT 30 DAYS/)
})

test('reset form requires a verified session and signup offers password confirmation', () => {
  const props = { configured: true, canResetPassword: false, onModeChange() {}, onSignIn() {}, onSignUp() {}, onRequestReset() {}, onUpdatePassword() {}, onExploreDemo() {} }
  const reset = renderToStaticMarkup(createElement(AuthPage, { ...props, mode: 'reset-password' }))
  assert.match(reset, /Request a new reset link/)
  assert.doesNotMatch(reset, /name="password"/)
  const signup = renderToStaticMarkup(createElement(AuthPage, { ...props, mode: 'sign-up' }))
  assert.match(signup, /name="confirmPassword"/)
  assert.match(signup, /autocomplete="new-password"/i)
  assert.match(signup, /Create account/)
})

test('separate accounts cannot load each other’s or unowned prototype payments', () => {
  const records = createDemoSubscriptions()
  const values = new Map([
    [subscriptionKeyForUser('account-a'), JSON.stringify([records[0]])],
    [subscriptionKeyForUser('account-b'), JSON.stringify([records[1]])],
    [subscriptionStorageKey, JSON.stringify(records)],
  ])
  globalThis.localStorage = { getItem: key => values.get(key) ?? null }
  try {
    assert.equal(loadSubscriptions('account-a')[0].name, 'Netflix')
    assert.equal(loadSubscriptions('account-b')[0].name, 'Spotify')
    assert.deepEqual(loadSubscriptions('new-account'), [])
    const html = renderToStaticMarkup(createElement(WorkspacePage, { userId: 'new-account', initialName: 'New Person', onSignOut() {} }))
    assert.match(html, /Add your first subscription/)
    assert.match(html, /aria-label="Sign out"/)
    assert.doesNotMatch(html, /class="subscription-name"/)
  } finally {
    delete globalThis.localStorage
  }
})
