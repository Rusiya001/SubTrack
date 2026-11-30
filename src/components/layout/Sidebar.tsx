import type { View } from '../../types/navigation'
import { Icon } from '../ui/Icon'

const navigationItems = [
  { label: 'Overview', icon: 'grid' },
  { label: 'Subscriptions', icon: 'layers' },
  { label: 'Calendar', icon: 'calendar' },
  { label: 'Shared subscriptions', icon: 'users' },
] as const

type SidebarProps = {
  view: View
  subscriptionCount: number
  onNavigate: (view: View) => void
  onSettings: () => void
  onHelp: () => void
}

export function Sidebar({ view, subscriptionCount, onNavigate, onSettings, onHelp }: SidebarProps) {
  return (
    <aside className="sidebar">
      <a
        href="#"
        className="wordmark"
        onClick={event => { event.preventDefault(); onNavigate('Overview') }}
        aria-label="SubTrack home"
      >
        <span className="logo-symbol"><span /><span /></span>
        subtrack<span className="logo-period">.</span>
      </a>
      <div className="workspace-label">YOUR WORKSPACE</div>
      <nav aria-label="Main navigation">
        {navigationItems.map(item => (
          <button
            key={item.label}
            className={`nav-item ${view === item.label ? 'selected' : ''}`}
            onClick={() => onNavigate(item.label)}
            aria-label={item.label}
            aria-current={view === item.label ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
            {item.label === 'Subscriptions' && <span className="nav-count">{subscriptionCount}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="little-note">
          <span className="note-icon"><Icon name="sparkles" size={21} /></span>
          <strong>Small payments.<br />Bigger picture.</strong>
          <p>A little awareness goes a long way.</p>
          <span className="note-decoration" aria-hidden="true">✳</span>
        </div>
        <button className="nav-item" onClick={onSettings} aria-label="Settings">
          <Icon name="settings" />Settings
        </button>
        <button className="nav-item" onClick={onHelp} aria-label="A little help">
          <Icon name="help" />A little help
        </button>
        <div className="sidebar-footer"><span className="footer-dot" /> Less noise. More clarity.</div>
      </div>
    </aside>
  )
}
