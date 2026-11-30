import { Fragment, useCallback, useState } from 'react'
import type { InfoDialog, View } from './types/navigation'
import type { Subscription } from './types/subscription'
import { pageDetails } from './data/navigation'
import { getSubscriptionSummary } from './lib/subscriptions'
import { useProfile } from './hooks/useProfile'
import { useSubscriptions } from './hooks/useSubscriptions'
import { Sidebar } from './components/layout/Sidebar'
import { Header } from './components/layout/Header'
import { PageHeading } from './components/layout/PageHeading'
import { Footer } from './components/layout/Footer'
import { DemoBanner } from './components/layout/DemoBanner'
import { SummaryCards } from './components/dashboard/SummaryCards'
import { SubscriptionForm } from './components/subscriptions/SubscriptionForm'
import { HelpDialog } from './components/dialogs/HelpDialog'
import { SettingsDialog } from './components/dialogs/SettingsDialog'
import { RemindersDialog } from './components/dialogs/RemindersDialog'
import { Toast } from './components/ui/Toast'
import { OverviewPage } from './pages/OverviewPage'
import { SubscriptionsPage } from './pages/SubscriptionsPage'
import { SharedSubscriptionsPage } from './pages/SharedSubscriptionsPage'
import { CalendarPage } from './pages/CalendarPage'
import './styles/app.css'

function App() {
  const [view, setView] = useState<View>('Overview')
  const [editor, setEditor] = useState<Subscription | 'new' | null>(null)
  const [info, setInfo] = useState<InfoDialog | null>(null)
  const [toast, setToast] = useState('')
  const [demoName, setDemoName] = useState('friend')
  const tracker = useSubscriptions()
  const profile = useProfile()
  const summary = getSubscriptionSummary(tracker.subscriptions)
  const storageWarning = !tracker.isDemo && (tracker.storageWarning || profile.storageWarning)
  const displayName = tracker.isDemo ? demoName : profile.name
  const details = pageDetails[view]
  const dismissToast = useCallback(() => setToast(''), [])

  function changeDemoMode(enabled: boolean) {
    setEditor(null)
    setInfo(null)
    setToast('')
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

  function saveSubscription(subscription: Subscription) {
    tracker.saveSubscription(subscription)
    setEditor(null)
    setToast(editor === 'new'
      ? `${subscription.name} added. One less thing to remember.`
      : `${subscription.name} updated.`)
  }

  function deleteSubscription(id: string) {
    tracker.deleteSubscription(id)
    setEditor(null)
    setToast('Subscription removed from your tracker.')
  }

  function markUsed(subscription: Subscription) {
    tracker.markSubscriptionUsed(subscription)
    setToast(`${subscription.name} marked as used today. Nice!`)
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
      isDemo: tracker.isDemo,
      onExploreDemo: tracker.isDemo ? undefined : () => changeDemoMode(true),
      onAdd: addSubscription,
      onSelect: selectSubscription,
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
      />
      <div className="main-shell">
        <Header
          view={view}
          name={displayName}
          isDemo={tracker.isDemo}
          onExploreDemo={() => changeDemoMode(true)}
          hasReminders={Boolean(summary.unused || summary.upcoming.length || summary.overdue.length)}
          onReminders={() => setInfo('notifications')}
          onSettings={() => setInfo('settings')}
        />
        <main>
          {tracker.isDemo && <DemoBanner onExit={() => changeDemoMode(false)} />}
          <PageHeading title={details.title} description={details.description} onAdd={addSubscription} />
          {storageWarning && (
            <div className="storage-warning" role="alert">
              Browser storage is unavailable. Changes will last only for this session.
            </div>
          )}
          <SummaryCards summary={summary} onViewShared={() => setView('Shared subscriptions')} />
          <Fragment key={tracker.isDemo ? 'demo' : 'personal'}>{renderPage()}</Fragment>
          <Footer />
        </main>
      </div>
      {editor && (
        <SubscriptionForm
          subscription={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={saveSubscription}
          onDelete={deleteSubscription}
        />
      )}
      {info === 'help' && <HelpDialog onClose={() => setInfo(null)} />}
      {info === 'settings' && (
        <SettingsDialog name={displayName} isDemo={tracker.isDemo} onSave={saveProfile} onClose={() => setInfo(null)} />
      )}
      {info === 'notifications' && (
        <RemindersDialog
          unused={summary.unused}
          overdue={summary.overdue}
          upcoming={summary.upcoming}
          onMarkUsed={markUsed}
          onSelect={selectSubscription}
          onClose={() => setInfo(null)}
        />
      )}
      <Toast message={toast} onDismiss={dismissToast} />
    </div>
  )
}

export default App
