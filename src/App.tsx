import { useMemo, useState } from 'react'
import type { AuthMode } from './types/auth'
import { useAuth } from './hooks/useAuth'
import { authModeFromUrl, setAuthModeInUrl } from './lib/authRoutes'
import { readAuthConfig } from './lib/authConfig'
import { createSubscriptionsApi } from './lib/subscriptionsApi'
import { AuthPage } from './pages/AuthPage'
import { WorkspacePage } from './pages/WorkspacePage'
import './styles/app.css'
import './styles/auth.css'

function App() {
  const auth = useAuth()
  const [mode, setMode] = useState<AuthMode>(() =>
    typeof window === 'undefined' ? 'sign-in' : authModeFromUrl(window.location.href),
  )
  const [guestDemo, setGuestDemo] = useState(false)
  const [accountNotice, setAccountNotice] = useState('')
  const session = auth.session && auth.session.expiresAt * 1000 > Date.now() ? auth.session : null
  const activeMode = auth.recovery ? 'reset-password' : mode
  const userId = session?.user.id
  const repository = useMemo(() => userId
    ? createSubscriptionsApi(readAuthConfig(import.meta.env), auth.client, userId)
    : undefined, [auth.client, userId])

  function changeMode(next: AuthMode) {
    auth.client.clearRecovery()
    setMode(next)
    setAuthModeInUrl(next)
    setAccountNotice('')
  }

  async function signOut() {
    setGuestDemo(false)
    changeMode('sign-in')
    await auth.client.signOut()
  }

  async function updatePassword(password: string) {
    await auth.client.updatePassword(password)
    setMode('sign-in')
    setAccountNotice('Your password has been updated. You’re ready to go.')
  }

  if (guestDemo && !auth.loading) {
    return <WorkspacePage key="guest-demo" demoOnly onExitDemo={() => setGuestDemo(false)} />
  }

  if (!auth.loading && session && activeMode !== 'reset-password') {
    return (
      <WorkspacePage
        key={session.user.id}
        userId={session.user.id}
        repository={repository}
        initialName={session.user.name}
        email={session.user.email}
        onSignOut={() => { void signOut() }}
        accountNotice={accountNotice}
        sessionError={auth.error}
      />
    )
  }

  return (
    <AuthPage
      key={activeMode}
      mode={activeMode}
      configured={auth.client.configured}
      initializing={auth.loading}
      canResetPassword={Boolean(session)}
      sessionError={auth.error}
      onModeChange={changeMode}
      onSignIn={auth.client.signIn}
      onSignUp={auth.client.signUp}
      onRequestReset={auth.client.requestPasswordReset}
      onUpdatePassword={updatePassword}
      onExploreDemo={() => setGuestDemo(true)}
    />
  )
}

export default App
