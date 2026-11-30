import { useEffect } from 'react'
import { Icon } from './Icon'

type ToastProps = {
  message: string
  onDismiss: () => void
  duration?: number
}

export function Toast({ message, onDismiss, duration = 4000 }: ToastProps) {
  useEffect(() => {
    if (!message) return
    const timeout = window.setTimeout(onDismiss, duration)
    return () => window.clearTimeout(timeout)
  }, [message, onDismiss, duration])

  if (!message) return null

  return (
    <div className="toast" role="status">
      <span><Icon name="check" size={17} /></span>
      {message}
      <button className="icon-button" aria-label="Dismiss notification" onClick={onDismiss}>
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
