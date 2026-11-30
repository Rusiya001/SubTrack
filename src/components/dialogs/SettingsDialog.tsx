import type { FormEvent } from 'react'
import { Modal } from '../ui/Modal'

type SettingsDialogProps = {
  name: string
  onSave: (name: string) => void
  onClose: () => void
}

export function SettingsDialog({ name, onSave, onClose }: SettingsDialogProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onSave(String(data.get('name')).trim() || 'friend')
  }

  return (
    <Modal title="Your little workspace." onClose={onClose}>
      <form className="subscription-form" onSubmit={handleSubmit}>
        <label>
          What should we call you?
          <input name="name" defaultValue={name === 'friend' ? '' : name} placeholder="Your first name" maxLength={40} autoFocus />
        </label>
        <label>Currency<input value="LKR — Sri Lankan rupee (Rs.)" readOnly /></label>
        <p className="settings-note">
          This first version saves your subscriptions in your browser on this device.
        </p>
        <div className="form-actions">
          <button className="primary-button">Save preferences</button>
        </div>
      </form>
    </Modal>
  )
}
