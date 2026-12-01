import { Fragment, useCallback, useState } from 'react'
import type { InfoDialog, View } from '../types/navigation'
import type { Subscription } from '../types/subscription'
import type { SubscriptionRepository } from '../types/subscriptionRepository'
import { pageDetails } from '../data/navigation'
import { getSubscriptionSummary } from '../lib/subscriptions'
import { useProfile } from '../hooks/useProfile'
import { useSubscriptions } from '../hooks/useSubscriptions'
import { Sidebar } from '../components/layout/Sidebar'
import { Header } from '../components/layout/Header'
import { PageHeading } from '../components/layout/PageHeading'
import { Footer } from '../components/layout/Footer'
import { DemoBanner } from '../components/layout/DemoBanner'
import { SummaryCards } from '../components/dashboard/SummaryCards'
import { SubscriptionForm } from '../components/subscriptions/SubscriptionForm'
import { HelpDialog } from '../components/dialogs/HelpDialog'
import { SettingsDialog } from '../components/dialogs/SettingsDialog'
import { RemindersDialog } from '../components/dialogs/RemindersDialog'
import { Toast } from '../components/ui/Toast'
import { OverviewPage } from './OverviewPage'
import { SubscriptionsPage } from './SubscriptionsPage'
import { SharedSubscriptionsPage } from './SharedSubscriptionsPage'
import { CalendarPage } from './CalendarPage'
import { WorkspaceStatus } from '../components/subscriptions/WorkspaceStatus'
import { LocalImportBanner } from '../components/subscriptions/LocalImportBanner'
import { PaymentDialog } from '../components/subscriptions/PaymentDialog'
import { shortDate } from '../utils/date'

type WorkspacePageProps = {
  userId?: string
  initialName?: string
  email?: string
  demoOnly?: boolean
  onExitDemo?: () => void
  onSignOut?: () => void
  accountNotice?: string
  sessionError?: string | null
  repository?: SubscriptionRepository
}

export function WorkspacePage({
  userId, initialName, email, demoOnly = false, onExitDemo, onSignOut, accountNotice, sessionError, repository,
}: WorkspacePageProps) {
  const [view, setView] = useState<View>('Overview')
  const [editor, setEditor] = useState<Subscription | 'new' | null>(null)
  const [payment, setPayment] = useState<Subscription | null>(null)
  const [info, setInfo] = useState<InfoDialog | null>(null)
  const [toast, setToast] = useState('')
  const [demoName, setDemoName] = useState('friend')
  const [actionError, setActionError] = useState('')
  const [importDismissed, setImportDismissed] = useState(false)
  const tracker = useSubscriptions(userId, demoOnly, repository)
  const profile = useProfile(userId, initialName)
  const summary = getSubscriptionSummary(tracker.subscriptions)
  const storageWarning = !tracker.isDemo && profile.storageWarning
  const displayName = tracker.isDemo ? demoName : profile.name
  const details = pageDetails[view]
  const dismissToast = useCallback(() => setToast(''), [])

  function changeDemoMode(enabled: boolean) {
    if (!enabled && demoOnly) { onExitDemo?.(); return }
    setEditor(null)
    setPayment(null)
    setInfo(null)
    setToast('')
    setActionError('')
    setView('Overview')
    setDemoName('friend')
    if (enabled) tracker.startDemo()
    else tracker.exitDemo()
  }

  function addSubscription() {
    setEditor('new')
  }

  function selectSubscription(subscription: Subscription) {
    setInfo(null)
    setEditor(subscription)
  }

  async function saveSubscription(subscription: Subscription) {
    await tracker.saveSubscription(subscription)
    setEditor(null)
    setToast(editor === 'new'
      ? `${subscription.name} added. One less thing to remember.`
      : `${subscription.name} updated.`)
  }

  async function deleteSubscription(id: string) {
    await tracker.deleteSubscription(id)
    setEditor(null)
    setToast('Subscription removed from your tracker.')
  }

  function openPayment(subscription: Subscription) {
    setEditor(null)
    setInfo(null)
    setPayment(subscription)
  }

  async function markPaid(subscription: Subscription) {
    const saved = await tracker.markSubscriptionPaid(subscription)
    setPayment(null)
    setToast(`${subscription.name} payment recorded. Next due ${shortDate(saved.nextDate)}.`)
  }

  async function markUsed(subscription: Subscription) {
    setActionError('')
    try {
      await tracker.markSubscriptionUsed(subscription)
      setToast(`${subscription.name} marked as used today. Nice!`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Your check-in couldn’t be saved. Please try again.')
    }
  }

  async function importPayments() {
    setActionError('')
    try {
      await tracker.importLocalSubscriptions()
      setToast('Your earlier payments are now saved to your account.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The import couldn’t be completed. Your browser copy is still available.')
    }
  }

  function saveProfile(name: string) {
    if (tracker.isDemo) setDemoName(name)
    else profile.saveName(name)
    setInfo(null)
    setToast('Your workspace feels a little more you.')
  }

  function renderPage() {
    const listProps = {
      subscriptions: tracker.subscriptions,
      storageWarning,
      cloudBacked: Boolean(repository),
      isDemo: tracker.isDemo,
      onExploreDemo: tracker.isDemo ? undefined : () => changeDemoMode(true),
      onAdd: addSubscription,
      onSelect: selectSubscription,
      onMarkPaid: openPayment,
      busy: tracker.saving,
    }

    switch (view) {
      case 'Overview':
        return (
          <OverviewPage
            {...listProps}
            summary={summary}
            name={displayName}
            onMarkUsed={markUsed}
            onCalendar={() => setView('Calendar')}
          />
        )
      case 'Subscriptions':
        return <SubscriptionsPage {...listProps} />
      case 'Shared subscriptions':
        return <SharedSubscriptionsPage {...listProps} savings={summary.savings} />
      case 'Calendar':
        return <CalendarPage subscriptions={tracker.subscriptions} onSelect={selectSubscription} />
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        subscriptionCount={tracker.subscriptions.length}
        onNavigate={setView}
        onSettings={() => setInfo('settings')}
        onHelp={() => setInfo('help')}
        onSignOut={onSignOut}
      />
      <div className="main-shell">
        <Header
          view={view}
          name={displayName}
          email={demoOnly ? undefined : email}
          onSignOut={onSignOut}
          isDemo={tracker.isDemo}
          onExploreDemo={() => changeDemoMode(true)}
          hasReminders={Boolean(summary.unused || summary.upcoming.length || summary.overdue.length)}
          onReminders={() => setInfo('notifications')}
          remindersDisabled={!tracker.hasLoaded}
          onSettings={() => setInfo('settings')}
        />
        <main>
          {accountNotice && <div className="account-notice" role="status">{accountNotice}</div>}
          {sessionError && <div className="storage-warning" role="alert">{sessionError}</div>}
          {tracker.isDemo && <DemoBanner onExit={() => changeDemoMode(false)} />}
          <PageHeading title={details.title} description={details.description} onAdd={addSubscription} disabled={!tracker.hasLoaded || tracker.saving} />
          {storageWarning && (
            <div className="storage-warning" role="alert">
              Your display-name preference couldn’t be saved on this device.
            </div>
          )}
          {!tracker.hasLoaded ? (
            <WorkspaceStatus loading={tracker.loading} error={tracker.error} onRetry={() => { void tracker.load() }} />
          ) : (
            <>
              {repository && !tracker.isDemo && (
                <div className="workspace-sync-bar">
                  <span>{tracker.loading ? 'Refreshing your payments…' : tracker.saving ? 'Saving your changes…' : 'Your account, on every device.'}</span>
                  <button className="text-button" disabled={tracker.loading || tracker.saving} onClick={() => { void tracker.load() }}>Refresh payments</button>
                </div>
              )}
              {(tracker.error || actionError) && !tracker.isDemo && (
                <div className="workspace-error" role="alert">
                  <span>{actionError || tracker.error}</span>
                  <button className="secondary-button" disabled={tracker.saving || tracker.loading} onClick={() => { setActionError(''); void tracker.load() }}>Refresh</button>
                </div>
              )}
              {tracker.pendingImportCount > 0 && !importDismissed && (
                <LocalImportBanner count={tracker.pendingImportCount} busy={tracker.saving} importing={tracker.importing} onImport={() => { void importPayments() }} onDismiss={() => setImportDismissed(true)} />
              )}
              <SummaryCards summary={summary} onViewShared={() => setView('Shared subscriptions')} />
              <Fragment key={tracker.isDemo ? 'demo' : 'personal'}>{renderPage()}</Fragment>
            </>
          )}
          <Footer />
        </main>
      </div>
      {editor && (
        <SubscriptionForm
          key={editor === 'new' ? 'new' : editor.id}
          subscription={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={saveSubscription}
          onDelete={deleteSubscription}
          pending={tracker.saving}
          onLoadHistory={tracker.paymentHistory}
        />
      )}
      {payment && (
        <PaymentDialog
          key={`${payment.id}:${payment.nextDate}`}
          subscription={payment}
          loadHistory={tracker.paymentHistory}
          onConfirm={markPaid}
          onClose={() => setPayment(null)}
          pending={tracker.saving}
        />
      )}
      {info === 'help' && <HelpDialog onClose={() => setInfo(null)} />}
      {info === 'settings' && (
        <SettingsDialog name={displayName} email={demoOnly ? undefined : email} isDemo={tracker.isDemo} cloudBacked={Boolean(repository)} onSave={saveProfile} onClose={() => setInfo(null)} />
      )}
      {info === 'notifications' && (
        <RemindersDialog
          unused={summary.unused}
          overdue={summary.overdue}
          upcoming={summary.upcoming}
          onMarkUsed={markUsed}
          busy={tracker.saving}
          onSelect={selectSubscription}
          onClose={() => setInfo(null)}
        />
      )}
      <Toast message={toast} onDismiss={dismissToast} />
    </div>
  )
}

