import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

type ModalProps = {
  title: string
  children: ReactNode
  onClose: () => void
  preventClose?: boolean
}

export function Modal({ title, children, onClose, preventClose = false }: ModalProps) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!preventClose) onClose() }}
      onClick={event => {
        if (!preventClose && event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal-heading">
        <h2 id={titleId}>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Close dialog" disabled={preventClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
