import { Icon } from '../ui/Icon'

type DemoBannerProps = { onExit: () => void }

export function DemoBanner({ onExit }: DemoBannerProps) {
  return (
    <section className="demo-banner" aria-label="Demo mode">
      <span className="demo-banner-icon"><Icon name="sparkles" size={20} /></span>
      <div>
        <strong>You’re exploring demo mode</strong>
        <p>These are example subscriptions. Changes here are temporary.</p>
      </div>
      <button className="secondary-button" onClick={onExit}>Exit demo</button>
    </section>
  )
}
