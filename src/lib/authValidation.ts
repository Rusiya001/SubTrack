import type { AuthMode } from '../types/auth'

export const minimumPasswordLength = 8

export function validateAuthForm(mode: AuthMode, password: string, confirmation: string) {
  if (mode === 'sign-up' || mode === 'reset-password') {
    if (password.length < minimumPasswordLength) return 'Use a password with at least 8 characters.'
    if (password !== confirmation) return 'Your passwords don’t match. Please try again.'
  }
  return null
}
