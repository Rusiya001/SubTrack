import type { FormEvent } from 'react'
import { Modal } from '../ui/Modal'

type SettingsDialogProps = {
  name: string
  onSave: (name: string) => void
  onClose: () => void
  isDemo?: boolean
  email?: string
  cloudBacked?: boolean
}

export function SettingsDialog({ name, onSave, onClose, isDemo = false, email, cloudBacked = false }: SettingsDialogProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onSave(String(data.get('name')).trim() || 'friend')
  }

  return (
    <Modal title="Your little workspace." onClose={onClose}>
      <form className="subscription-form" onSubmit={handleSubmit}>
        {email && <label>Account email<input value={email} readOnly /></label>}
        <label>
          What should we call you?
          <input name="name" defaultValue={name === 'friend' ? '' : name} placeholder="Your first name" maxLength={40} autoFocus />
        </label>
        <label>Currency<input value="LKR — Sri Lankan rupee (Rs.)" readOnly /></label>
        <p className="settings-note">
          {isDemo
            ? 'Demo profile changes last until you leave demo mode.'
            : cloudBacked ? 'Subscriptions are saved to your account. This display-name preference stays on this device.'
              : 'This first version saves your subscriptions in your browser on this device.'}
        </p>
        <div className="form-actions">
          <button className="primary-button">Save preferences</button>
        </div>
      </form>
    </Modal>
  )
}
