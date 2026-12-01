import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Category, Subscription } from '../../types/subscription'
import { categories } from '../../data/categories'
import { dateKey, offsetDate, parseDate, today } from '../../utils/date'
import { Modal } from '../ui/Modal'
import type { PaymentHistoryLoader } from '../../types/payment'
import { PaymentHistoryPanel } from './PaymentHistory'

type SubscriptionFormProps = {
  subscription?: Subscription
  onSave: (subscription: Subscription) => void | Promise<void>
  onDelete: (id: string) => void | Promise<void>
  onClose: () => void
  pending?: boolean
  onLoadHistory?: PaymentHistoryLoader
}

export function SubscriptionForm({ subscription, onSave, onDelete, onClose, pending = false, onLoadHistory }: SubscriptionFormProps) {
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [subscriptionId] = useState(() => subscription?.id ?? crypto.randomUUID())
  const [showHistory, setShowHistory] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending) return
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    const amount = Number(data.get('amount'))
    const members = Number(data.get('members'))
    const nextDate = String(data.get('date'))

    if (
      !name || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000
      || !Number.isInteger(members) || members < 1 || members > 20
      || !Number.isFinite(parseDate(nextDate).getTime())
    ) {
      setError('Please check the name, amount, dates, and number of people before saving.')
      return
    }

    setError('')
    setBusy(true)
    try {
      await onSave({
        id: subscriptionId,
        name,
        plan: String(data.get('plan')).trim() || 'Personal plan',
        category: data.get('category') as Category,
        amount,
        cycle: data.get('cycle') as Subscription['cycle'],
        nextDate,
        lastUsed: subscription?.lastUsed ?? dateKey(today()),
        members,
        paused: data.get('paused') === 'on',
        brand: subscription?.brand ?? (
          name.toLowerCase().includes('netflix') ? 'netflix'
            : name.toLowerCase().includes('spotify') ? 'spotify' : 'custom'
        ),
      })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Your subscription couldn’t be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!subscription || busy || pending) return
    if (!deleting) { setDeleting(true); return }
    setError('')
    setBusy(true)
    try {
      await onDelete(subscription.id)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Your subscription couldn’t be deleted. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={subscription ? 'Subscription details' : 'A little more organized.'} onClose={onClose} preventClose={busy}>
      <p className="modal-description">
        {subscription
          ? 'Keep the details up to date. Your future self will thank you.'
          : 'Add a recurring payment. We’ll keep it in view.'}
      </p>
      {subscription && onLoadHistory && (
        <div className="subscription-history-panel">
          <button className="text-button history-toggle" type="button" aria-expanded={showHistory} disabled={busy} onClick={() => setShowHistory(previous => !previous)}>
            {showHistory ? 'Hide payment history' : 'View payment history'}
          </button>
          {showHistory && <PaymentHistoryPanel subscriptionId={subscription.id} load={onLoadHistory} />}
        </div>
      )}
      <form onSubmit={handleSubmit} className="subscription-form" aria-busy={busy}>
        {error && <p className="form-error" role="alert">{error}</p>}
        <fieldset className="subscription-fields" disabled={busy || pending}>
        <label>
          Subscription name
          <input name="name" placeholder="e.g. Netflix" defaultValue={subscription?.name} maxLength={60} required autoFocus />
        </label>
        <label>
          Plan or description
          <input name="plan" placeholder="e.g. Premium plan" defaultValue={subscription?.plan} maxLength={80} />
        </label>
        <div className="form-row">
          <label>
            Amount (LKR)
            <input name="amount" type="number" min="0.01" max="1000000000" step="0.01" placeholder="2,490" defaultValue={subscription?.amount} required />
          </label>
          <label>
            Billing cycle
            <select name="cycle" defaultValue={subscription?.cycle ?? 'Monthly'}>
              <option>Monthly</option><option>Yearly</option>
            </select>
          </label>
        </div>
        <div className="form-row">
          <label>
            Next payment
            <input name="date" type="date" defaultValue={subscription?.nextDate ?? offsetDate(1)} required />
          </label>
          <label>
            Category
            <select name="category" defaultValue={subscription?.category ?? 'Entertainment'}>
              {categories.map(category => <option key={category}>{category}</option>)}
            </select>
          </label>
        </div>
        <label>
          Split between how many people? <span className="optional">Including you</span>
          <input name="members" type="number" min="1" max="20" step="1" defaultValue={subscription?.members ?? 1} required />
        </label>
        {subscription && (
          <label className="checkbox-label">
            <input name="paused" type="checkbox" defaultChecked={subscription.paused} />
            Pause tracking this subscription
          </label>
        )}
        <div className="form-actions">
          {subscription && (
            <button className="delete-button" type="button" onClick={handleDelete}>
              {deleting ? 'Confirm delete' : 'Delete'}
            </button>
          )}
          <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
          <button className="primary-button" type="submit">
            {busy ? 'Saving…' : subscription ? 'Save changes' : 'Add subscription'}
          </button>
        </div>
        </fieldset>
      </form>
    </Modal>
  )
}
