import { useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthMode } from '../types/auth'
import { minimumPasswordLength, validateAuthForm } from '../lib/authValidation'
import { AuthLayout } from '../components/auth/AuthLayout'
import { PasswordField } from '../components/auth/PasswordField'
import { Icon } from '../components/ui/Icon'

type AuthPageProps = {
  mode: AuthMode
  configured: boolean
  initializing?: boolean
  canResetPassword: boolean
  sessionError?: string | null
  onModeChange: (mode: AuthMode) => void
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (name: string, email: string, password: string) => Promise<boolean>
  onRequestReset: (email: string) => Promise<void>
  onUpdatePassword: (password: string) => Promise<void>
  onExploreDemo: () => void
}

const copy: Record<AuthMode, { title: string; description: string; action: string }> = {
  'sign-in': { title: 'A little peace of mind.', description: 'Welcome back. Your recurring payments have a home.', action: 'Sign in' },
  'sign-up': { title: 'Your calmer workspace awaits.', description: 'Create an account and start with a clean slate.', action: 'Create account' },
  'forgot-password': { title: 'Let’s get you back in.', description: 'Enter your email and we’ll send a password reset link.', action: 'Send reset link' },
  'reset-password': { title: 'A fresh start.', description: 'Choose a new password for your SubTrack account.', action: 'Save new password' },
}

export function AuthPage({
  mode, configured, initializing = false, canResetPassword, sessionError,
  onModeChange, onSignIn, onSignUp, onRequestReset, onUpdatePassword, onExploreDemo,
}: AuthPageProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const details = copy[mode]
  const hasPassword = mode !== 'forgot-password'
  const newPassword = mode === 'sign-up' || mode === 'reset-password'
  const disabled = busy || !configured || initializing
  const lostReset = mode === 'reset-password' && !canResetPassword && !initializing

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email') ?? '').trim()
    const password = String(data.get('password') ?? '')
    const validation = validateAuthForm(mode, password, String(data.get('confirmPassword') ?? ''))
    setError('')
    setMessage('')
    if (validation) { setError(validation); return }
    setBusy(true)

    try {
      switch (mode) {
        case 'sign-in':
          await onSignIn(email, password)
          break
        case 'sign-up': {
          const signedIn = await onSignUp(String(data.get('name') ?? '').trim(), email, password)
          if (!signedIn) setMessage('Check your inbox for a confirmation link, then return here to sign in. If you already have an account, try signing in instead.')
          break
        }
        case 'forgot-password':
          await onRequestReset(email)
          setMessage('If an account exists for that email, you’ll receive a reset link shortly. Check your inbox and spam folder.')
          break
        case 'reset-password':
          await onUpdatePassword(password)
          break
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout onHome={() => onModeChange('sign-in')}>
      <div className="auth-card">
        <span className="auth-card-icon"><Icon name="lock" size={22} /></span>
        <p className="auth-eyebrow">WELCOME TO SUBTRACK</p>
        <h1>{details.title}</h1>
        <p className="auth-description">{details.description}</p>
        {initializing ? (
          <div className="auth-session-loading" role="status"><span className="auth-spinner" />Checking your session…</div>
        ) : (
          <>
            {!configured && <p className="auth-message" role="status">Account access is being set up. You can still explore SubTrack in demo mode.</p>}
            {(error || sessionError) && <p className="auth-error" role="alert">{error || sessionError}</p>}
            {message && <p className="auth-success" role="status">{message}</p>}
            {lostReset ? (
              <div className="auth-reset-expired">
                <p>Open the link in your reset email to choose a new password. If it’s expired, request a new one.</p>
                <button className="primary-button" onClick={() => onModeChange('forgot-password')} disabled={busy}>Request a new reset link</button>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy}>
                {mode === 'sign-up' && <label className="auth-field">Your name<input name="name" autoComplete="name" maxLength={80} placeholder="What should we call you?" disabled={disabled} /></label>}
                {mode !== 'reset-password' && <label className="auth-field">Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required disabled={disabled} /></label>}
                {hasPassword && <PasswordField label={newPassword ? 'New password' : 'Password'} name="password" autoComplete={newPassword ? 'new-password' : 'current-password'} minLength={newPassword ? minimumPasswordLength : undefined} hint={newPassword ? 'Use at least 8 characters.' : undefined} disabled={disabled} />}
                {newPassword && <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" minLength={minimumPasswordLength} disabled={disabled} />}
                {mode === 'sign-in' && <button className="auth-forgot-link" type="button" onClick={() => onModeChange('forgot-password')} disabled={busy}>Forgot password?</button>}
                <button className="primary-button auth-submit" type="submit" disabled={disabled}>{busy ? <><span className="auth-spinner" />One moment…</> : details.action}</button>
              </form>
            )}
            <div className="auth-switch">
              {mode === 'sign-in' ? <>New here? <button onClick={() => onModeChange('sign-up')} disabled={busy}>Create an account</button></>
                : mode === 'sign-up' ? <>Already have an account? <button onClick={() => onModeChange('sign-in')} disabled={busy}>Sign in</button></>
                  : <button onClick={() => onModeChange('sign-in')} disabled={busy}>{canResetPassword ? 'Continue to workspace' : 'Back to sign in'}</button>}
            </div>
            <div className="auth-demo-divider"><span />OR TAKE A LOOK AROUND<span /></div>
            <button className="auth-demo-link" onClick={onExploreDemo} disabled={busy}><Icon name="sparkles" size={16} />Explore demo<span>No account needed</span></button>
          </>
        )}
      </div>
    </AuthLayout>
  )
}
