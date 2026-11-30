import type { AuthMode } from '../types/auth'

const modes: Record<string, AuthMode> = {
  signup: 'sign-up', forgot: 'forgot-password', reset: 'reset-password',
}

export function authModeFromUrl(url: string): AuthMode {
  const value = new URL(url).searchParams.get('auth') ?? ''
  return Object.hasOwn(modes, value) ? modes[value] : 'sign-in'
}

export function setAuthModeInUrl(mode: AuthMode) {
  const url = new URL(window.location.href)
  const value = Object.entries(modes).find(([, item]) => item === mode)?.[0]
  if (value) url.searchParams.set('auth', value)
  else url.searchParams.delete('auth')
  url.hash = ''
  window.history.replaceState(null, '', url.href)
}
