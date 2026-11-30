import type { View } from '../../types/navigation'
import { today } from '../../utils/date'
import { Icon } from '../ui/Icon'

type HeaderProps = {
  view: View
  name: string
  hasReminders: boolean
  onReminders: () => void
  onSettings: () => void
  isDemo: boolean
  onExploreDemo: () => void
}

export function Header({ view, name, hasReminders, onReminders, onSettings, isDemo, onExploreDemo }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        My workspace <Icon name="chevron" size={14} /><span>{view}</span>
      </div>
      <div className="topbar-right">
        {!isDemo && (
          <button className="explore-demo-button" aria-label="Explore demo" onClick={onExploreDemo}>
            <Icon name="sparkles" size={15} /><span>Explore demo</span>
          </button>
        )}
        <span className="today-date">
          <Icon name="calendar" size={16} />
          {today().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
        <span className="topbar-divider" />
        <button className="icon-button notification-button" aria-label="View reminders" onClick={onReminders}>
          <Icon name="bell" />
          {hasReminders && <span className="notification-dot" />}
        </button>
        <button className="avatar" aria-label="Profile settings" onClick={onSettings}>
          {name === 'friend' ? 'S' : name.charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  )
}
