import { Icon } from '../ui/Icon'

type EmptySubscriptionsProps = {
  shared: boolean
  onAdd: () => void
  onExploreDemo?: () => void
}

export function EmptySubscriptions({ shared, onAdd, onExploreDemo }: EmptySubscriptionsProps) {
  return (
    <div className="empty-state onboarding-empty-state">
      <span className="empty-workspace-icon"><Icon name={shared ? 'users' : 'wallet'} size={28} /></span>
      <h3>{shared ? 'Nothing shared just yet.' : 'A little clarity starts here.'}</h3>
      <p>
        {shared
          ? 'Add a subscription and set how many people share it.'
          : 'Add your recurring payments to see what’s coming up.'}
      </p>
      <button className="primary-button" onClick={onAdd}>
        <Icon name="plus" size={17} />
        {shared ? 'Add a shared subscription' : 'Add your first subscription'}
      </button>
      {onExploreDemo && (
        <button className="empty-demo-button" onClick={onExploreDemo}>
          Curious how it works? Explore demo
        </button>
      )}
    </div>
  )
}
