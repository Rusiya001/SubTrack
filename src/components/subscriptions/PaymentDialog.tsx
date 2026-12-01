import { useState } from 'react'
import type { Subscription } from '../../types/subscription'
import type { PaymentHistoryLoader } from '../../types/payment'
import { usePaymentHistory } from '../../hooks/usePaymentHistory'
import { nextBillingCycle } from '../../lib/billing'
import { money } from '../../utils/format'
import { daysBetween, longDate } from '../../utils/date'
import { Modal } from '../ui/Modal'
import { Icon } from '../ui/Icon'
import { Brand } from './Brand'
import { PaymentHistory } from './PaymentHistory'

type PaymentDialogProps = {
  subscription: Subscription
  loadHistory: PaymentHistoryLoader
  onConfirm: (subscription: Subscription) => Promise<void>
  onClose: () => void
  pending: boolean
}

export function PaymentDialog({ subscription, loadHistory, onConfirm, onClose, pending }: PaymentDialogProps) {
  const payments = usePaymentHistory(subscription.id, loadHistory)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  let nextDate = ''
  let previewError = ''
  try { nextDate = nextBillingCycle(subscription, payments.history).nextDate }
  catch (failure) { previewError = failure instanceof Error ? failure.message : 'The next payment date couldn’t be calculated.' }

  async function confirm() {
    if (busy || pending || payments.loading || payments.error || previewError || subscription.paused) return
    setBusy(true)
    setError('')
    try { await onConfirm(subscription) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Your payment couldn’t be recorded. Please try again.') }
    finally { setBusy(false) }
  }

  return (
    <Modal title="Record a payment" onClose={onClose} preventClose={busy}>
      <div className="payment-dialog-subscription"><Brand subscription={subscription} /><div><strong>{subscription.name}</strong><span>{subscription.plan}</span></div></div>
      <p className="modal-description">Already paid the provider? Mark this bill as paid to record it and move the next due date forward.</p>
      <dl className="payment-preview">
        <div><dt>Bill amount</dt><dd>{money(subscription.amount)}</dd></div>
        <div><dt>Bill due</dt><dd>{longDate(subscription.nextDate)}</dd></div>
        <div><dt>Next payment</dt><dd>{payments.loading ? 'Checking…' : payments.error || previewError ? 'Unavailable' : longDate(nextDate)}</dd></div>
      </dl>
      {subscription.members > 1 && <p className="payment-note">This records the full bill for this shared subscription.</p>}
      {nextDate && daysBetween(nextDate) < 0 && <p className="payment-note">This settles one billing period. The next date is still overdue; later bills are kept separate.</p>}
      {subscription.paused && <p className="form-error" role="alert">Resume this subscription before recording a payment.</p>}
      {(error || previewError) && <p className="form-error" role="alert">{error || previewError}</p>}
      <div className="payment-confirm-actions">
        <button className="secondary-button" type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="primary-button" type="button" onClick={() => { void confirm() }} disabled={busy || pending || payments.loading || Boolean(payments.error || previewError) || subscription.paused}>
          <Icon name="check" size={17} />{busy ? 'Recording…' : 'Mark as paid'}
        </button>
      </div>
      <PaymentHistory {...payments} />
    </Modal>
  )
}
