import { useId, useState } from 'react'
import { Icon } from '../ui/Icon'

type PasswordFieldProps = {
  label: string
  name: string
  autoComplete: 'current-password' | 'new-password'
  minLength?: number
  disabled?: boolean
  hint?: string
}

export function PasswordField({ label, name, autoComplete, minLength, disabled, hint }: PasswordFieldProps) {
  const id = useId()
  const [visible, setVisible] = useState(false)

  return (
    <label className="auth-field" htmlFor={id}>
      {label}
      <span className="password-input">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible(previous => !previous)}
          disabled={disabled}
        >
          <Icon name={visible ? 'eye-off' : 'eye'} size={18} />
        </button>
      </span>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </label>
  )
}
