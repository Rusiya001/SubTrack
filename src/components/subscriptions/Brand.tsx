import { Icon } from '../ui/Icon'
import type { Subscription } from '../../types/subscription'

type BrandProps = {
  subscription: Subscription
  small?: boolean
}

function BrandMark({ subscription }: Pick<BrandProps, 'subscription'>) {
  const { brand, name } = subscription

  switch (brand) {
    case 'netflix':
      return <span className="netflix-letter">N</span>
    case 'spotify':
      return (
        <svg viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="15" fill="currentColor" />
          <g stroke="#fff" strokeWidth="2.3" strokeLinecap="round">
            <path d="M8 12c6-2 11-1 16 1M9 17c5-1.8 10-1 14 1M10 22c4-1.3 8-.8 11 .8" />
          </g>
        </svg>
      )
    case 'adobe':
      return (
        <svg viewBox="0 0 30 30" fill="currentColor">
          <path d="M3 25 12 5H3v20ZM18 5l9 20V5h-9ZM15 12l6 13h-4l-2-5h-4l4-8Z" />
        </svg>
      )
    case 'google':
      return <span className="google-letter">G</span>
    case 'gym':
    case 'wifi':
    case 'phone':
      return <Icon name={brand} size={23} />
    default:
      return name.charAt(0).toUpperCase()
  }
}

export function Brand({ subscription, small = false }: BrandProps) {
  return (
    <span className={`brand-icon ${subscription.brand} ${small ? 'small' : ''}`} aria-hidden="true">
      <BrandMark subscription={subscription} />
    </span>
  )
}
