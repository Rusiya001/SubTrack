export type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password' | 'reset-password'

export type AuthUser = {
  id: string
  email: string
  name: string
}

export type AuthSession = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  user: AuthUser
}

export type AuthSnapshot = {
  session: AuthSession | null
  loading: boolean
  recovery: boolean
  error: string | null
}

export type AuthConfig = { url: string; publishableKey: string }
