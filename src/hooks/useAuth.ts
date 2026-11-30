import { useEffect, useState, useSyncExternalStore } from 'react'
import { createAuthClient } from '../lib/authClient'
import { readAuthConfig } from '../lib/authConfig'

export function useAuth() {
  const [client] = useState(() => createAuthClient(readAuthConfig(import.meta.env)))
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot)

  useEffect(() => {
    void client.initialize()
    const onStorage = (event: StorageEvent) => {
      if (event.key === client.storageKey || event.key === null) client.syncStoredSession()
    }
    const refresh = () => { void client.refreshSession() }
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh() }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [client])

  useEffect(() => {
    if (!state.session) return
    let cancelled = false
    let timer: number

    function schedule() {
      const current = client.getSnapshot()
      if (cancelled || !current.session) return
      const delay = current.error ? 30_000 : Math.max(10_000, current.session.expiresAt * 1000 - Date.now() - 60_000)
      timer = window.setTimeout(async () => {
        await client.refreshSession()
        schedule()
      }, Math.min(delay, 2_147_483_647))
    }

    schedule()
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [client, state.session])

  return { ...state, client }
}
