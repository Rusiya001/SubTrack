import type { AuthConfig, AuthSession, AuthSnapshot, AuthUser } from '../types/auth'

type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type ClientOptions = {
  storage?: BrowserStorage | null
  fetch?: typeof fetch
  getUrl?: () => string
  replaceUrl?: (url: string) => void
}

export class AuthRequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status = 0, code = '') {
    super(message)
    this.name = 'AuthRequestError'
    this.status = status
    this.code = code
  }
}

function object(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

function parseUser(value: unknown): AuthUser {
  const user = object(value)
  const metadata = object(user.user_metadata)
  if (typeof user.id !== 'string' || !user.id) throw new AuthRequestError('The account response was incomplete. Please sign in again.')
  return {
    id: user.id,
    email: typeof user.email === 'string' ? user.email : '',
    name: typeof metadata.full_name === 'string' ? metadata.full_name : '',
  }
}

function parseSession(value: unknown): AuthSession {
  const data = object(value)
  if (typeof data.access_token !== 'string' || !data.access_token || typeof data.refresh_token !== 'string' || !data.refresh_token) {
    throw new AuthRequestError('We couldn’t start your session. Please sign in again.')
  }
  const expiresAt = typeof data.expires_at === 'number'
    ? data.expires_at : Math.floor(Date.now() / 1000) + Number(data.expires_in)
  if (!Number.isFinite(expiresAt)) throw new AuthRequestError('Your session has expired. Please sign in again.')
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt, user: parseUser(data.user) }
}

function requestError(status: number, payload: unknown) {
  const data = object(payload)
  const code = String(data.error_code ?? data.code ?? '')
  const messages: Record<string, string> = {
    invalid_credentials: 'That email and password don’t match. Please try again.',
    email_not_confirmed: 'Please confirm your email before signing in. Check your inbox for the confirmation link.',
    user_already_exists: 'An account may already exist for this email. Try signing in or resetting your password.',
    email_exists: 'An account may already exist for this email. Try signing in or resetting your password.',
    weak_password: 'Choose a stronger password with at least 8 characters.',
    same_password: 'Choose a password you haven’t used for this account before.',
    otp_expired: 'This link has expired or has already been used. Request a new one.',
    signup_disabled: 'New accounts aren’t available right now. Please try again later.',
    email_address_invalid: 'Please enter a valid email address.',
    email_address_not_authorized: 'Email delivery isn’t ready for this address yet. Please contact the site owner.',
  }
  const message = status === 429
    ? 'Too many attempts. Please wait a moment before trying again.'
    : messages[code] ?? (status >= 500
      ? 'The account service is temporarily unavailable. Please try again shortly.'
      : 'We couldn’t complete that request. Check your details and try again.')
  return new AuthRequestError(message, status, code)
}

function browserStorage(): BrowserStorage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

export function createAuthClient(config: AuthConfig | null, options: ClientOptions = {}) {
  const storage = options.storage === undefined ? browserStorage() : options.storage
  const send = options.fetch ?? globalThis.fetch.bind(globalThis)
  const getUrl = options.getUrl ?? (() => window.location.href)
  const replaceUrl = options.replaceUrl ?? (url => window.history.replaceState(null, '', url))
  const storageKey = `subtrack-auth:${config?.url ?? 'unconfigured'}`
  const listeners = new Set<() => void>()
  let snapshot: AuthSnapshot = { session: null, loading: Boolean(config), recovery: false, error: null }
  let initialization: Promise<void> | null = null
  let refreshing: Promise<void> | null = null
  let revision = 0

  function publish(update: Partial<AuthSnapshot>) {
    snapshot = { ...snapshot, ...update }
    listeners.forEach(listener => listener())
  }

  function readStoredSession(): AuthSession | null {
    try {
      const value = object(JSON.parse(storage?.getItem(storageKey) ?? 'null'))
      const user = object(value.user)
      if (typeof value.accessToken !== 'string' || typeof value.refreshToken !== 'string'
        || typeof value.expiresAt !== 'number' || !Number.isFinite(value.expiresAt)
        || typeof user.id !== 'string' || !user.id || typeof user.email !== 'string' || typeof user.name !== 'string') return null
      return value as unknown as AuthSession
    } catch { return null }
  }

  function setSession(session: AuthSession | null) {
    try {
      if (session) storage?.setItem(storageKey, JSON.stringify(session))
      else storage?.removeItem(storageKey)
    } catch { /* In-memory sessions remain usable if browser storage is blocked. */ }
    publish({ session, loading: false, error: null, ...(!session ? { recovery: false } : {}) })
  }

  async function request(path: string, body?: unknown, token?: string, method = 'POST'): Promise<unknown> {
    if (!config) throw new AuthRequestError('Account access isn’t connected yet. Please try the demo for now.')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20_000)
    try {
      const response = await send(`${config.url}/auth/v1/${path}`, {
        method,
        headers: { apikey: config.publishableKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
        cache: 'no-store',
      })
      const text = await response.text()
      let payload: unknown = null
      try { payload = text ? JSON.parse(text) : null } catch { /* Handle non-JSON service failures below. */ }
      if (!response.ok) throw requestError(response.status, payload)
      return payload
    } catch (error) {
      if (error instanceof AuthRequestError) throw error
      throw new AuthRequestError('We couldn’t reach the account service. Check your connection and try again.')
    } finally {
      clearTimeout(timer)
    }
  }

  function redirectUrl(recovery = false) {
    const current = new URL(getUrl())
    return `${current.origin}${current.pathname}${recovery ? '?auth=reset' : ''}`
  }

  async function refreshSession(force = false) {
    if (refreshing) return refreshing
    const currentRevision = revision
    const refresh = async () => {
      if (revision !== currentRevision) return
      const stored = readStoredSession()
      const session = stored ?? snapshot.session
      if (!session) return
      // Another tab may have rotated the refresh token while this tab waited for the lock.
      if (!force && session.expiresAt * 1000 > Date.now() + 60_000) {
        if (revision === currentRevision && snapshot.session?.accessToken !== session.accessToken) setSession(session)
        return
      }
      try {
        const result = await request('token?grant_type=refresh_token', { refresh_token: session.refreshToken })
        if (revision === currentRevision) setSession(parseSession(result))
      } catch (error) {
        if (revision !== currentRevision) return
        if (error instanceof AuthRequestError && [400, 401, 403].includes(error.status)) setSession(null)
        publish({ loading: false, error: 'Your session couldn’t be renewed. Please reconnect or sign in again.' })
      }
    }
    refreshing = (async () => {
      if (typeof navigator !== 'undefined' && navigator.locks) {
        await navigator.locks.request(storageKey, refresh)
      } else {
        await refresh()
      }
    })().finally(() => { refreshing = null })
    return refreshing
  }

  async function initialize() {
    if (initialization) return initialization
    initialization = (async () => {
      if (!config) { publish({ loading: false }); return }
      const currentRevision = revision
      try {
        const url = new URL(getUrl())
        const fragment = new URLSearchParams(url.hash.slice(1))
        const callbackError = fragment.has('error') || fragment.has('error_code')
          || url.searchParams.has('error') || url.searchParams.has('error_code')
        const callback = fragment.has('access_token') || callbackError
        if (callback) {
          const recovery = fragment.get('type') === 'recovery' || url.searchParams.get('auth') === 'reset'
          url.hash = ''
          for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key)
          if (recovery) url.searchParams.set('auth', 'reset')
          replaceUrl(url.href)
          if (callbackError) {
            throw new AuthRequestError('This email link has expired or is invalid. Please request a new one.')
          }
          // Validate callback credentials with Supabase before opening the workspace.
          const user = await request('user', undefined, fragment.get('access_token') ?? '', 'GET')
          const session = parseSession({
            access_token: fragment.get('access_token'), refresh_token: fragment.get('refresh_token'),
            expires_in: Number(fragment.get('expires_in') ?? 3600), user,
          })
          if (revision === currentRevision) {
            setSession(session)
            publish({ recovery })
          }
        } else {
          const session = readStoredSession()
          if (!session) { setSession(null); return }
          publish({ session, recovery: url.searchParams.get('auth') === 'reset' })
          if (session.expiresAt * 1000 <= Date.now() + 60_000) await refreshSession()
          else {
            const user = await request('user', undefined, session.accessToken, 'GET')
            if (revision === currentRevision) setSession({ ...session, user: parseUser(user) })
          }
        }
      } catch (error) {
        if (revision !== currentRevision) return
        setSession(null)
        publish({ error: error instanceof Error ? error.message : 'Please sign in again.' })
      } finally {
        if (revision === currentRevision) publish({ loading: false })
      }
    })()
    return initialization
  }

  return {
    configured: Boolean(config),
    storageKey,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    initialize,
    refreshSession,
    syncStoredSession() {
      revision++
      publish({ session: readStoredSession(), loading: false, recovery: false, error: null })
    },
    async signIn(email: string, password: string) {
      const currentRevision = ++revision
      const result = await request('token?grant_type=password', { email: email.trim(), password })
      if (revision === currentRevision) setSession(parseSession(result))
    },
    async signUp(name: string, email: string, password: string) {
      const currentRevision = ++revision
      const result = object(await request(`signup?redirect_to=${encodeURIComponent(redirectUrl())}`, {
        email: email.trim(), password, data: { full_name: name.trim() },
      }))
      if (typeof result.access_token === 'string' && revision === currentRevision) {
        setSession(parseSession(result))
        return true
      }
      return false
    },
    async requestPasswordReset(email: string) {
      await request(`recover?redirect_to=${encodeURIComponent(redirectUrl(true))}`, { email: email.trim() })
    },
    async updatePassword(password: string) {
      await refreshSession()
      const session = snapshot.session
      if (!session || session.expiresAt * 1000 <= Date.now()) throw new AuthRequestError('Your reset link has expired. Request a new one.')
      await request('user', { password }, session.accessToken, 'PUT')
      const url = new URL(getUrl())
      url.searchParams.delete('auth')
      url.hash = ''
      replaceUrl(url.href)
      publish({ recovery: false, error: null })
    },
    async signOut() {
      const session = snapshot.session
      revision++
      // Clear local access immediately, even when offline or the server token has expired.
      setSession(null)
      if (session) {
        try { await request('logout?scope=local', undefined, session.accessToken) } catch { /* This device is already signed out. */ }
      }
    },
    clearRecovery() { publish({ recovery: false, error: null }) },
  }
}

export type AuthClient = ReturnType<typeof createAuthClient>
