import type { AuthConfig } from '../types/auth'

export function readAuthConfig(env: Record<string, unknown>): AuthConfig | null {
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
  const key = typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
    ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim() : ''

  if (!url || !key.startsWith('sb_publishable_') || key.length <= 'sb_publishable_'.length) return null

  try {
    const parsed = new URL(url)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null
    return { url: parsed.origin + parsed.pathname.replace(/\/$/, ''), publishableKey: key }
  } catch {
    return null
  }
}
