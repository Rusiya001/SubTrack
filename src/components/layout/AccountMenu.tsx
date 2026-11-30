import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from '../ui/Icon'

type AccountMenuProps = {
  name: string
  email?: string
  onSettings: () => void
  onSignOut?: () => void
}

export function AccountMenu({ name, email, onSettings, onSignOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const focusLast = useRef(false)

  useEffect(() => {
    if (!open) return
    const items = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
    if (items?.length) items[focusLast.current ? items.length - 1 : 0].focus()

    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    const index = items.findIndex(item => item === document.activeElement)
    let next: number

    switch (event.key) {
      case 'ArrowDown': next = (index + 1) % items.length; break
      case 'ArrowUp': next = (index - 1 + items.length) % items.length; break
      case 'Home': next = 0; break
      case 'End': next = items.length - 1; break
      default: return
    }

    event.preventDefault()
    items[next]?.focus()
  }

  function selectAction(action: () => void) {
    setOpen(false)
    trigger.current?.focus()
    action()
  }

  return (
    <div
      ref={container}
      className="account-menu-container"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="avatar"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => { focusLast.current = false; setOpen(previous => !previous) }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            focusLast.current = event.key === 'ArrowUp'
            setOpen(true)
          }
        }}
      >
        {name === 'friend' ? 'S' : name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="account-dropdown">
          <div className="account-dropdown-profile">
            <strong>{name === 'friend' ? 'Your account' : name}</strong>
            {email && <span>{email}</span>}
          </div>
          <div ref={menu} id={menuId} role="menu" aria-label="Account" onKeyDown={handleMenuKeyDown}>
            <button type="button" role="menuitem" tabIndex={-1} onClick={() => selectAction(onSettings)}>
              <Icon name="settings" size={17} />Settings
            </button>
            {onSignOut && (
              <button type="button" role="menuitem" tabIndex={-1} className="account-signout" onClick={() => selectAction(onSignOut)}>
                <Icon name="logout" size={17} />Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
