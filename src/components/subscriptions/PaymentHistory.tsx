import type { PaymentHistoryLoader, PaymentRecord } from '../../types/payment'
import { usePaymentHistory } from '../../hooks/usePaymentHistory'
import { money } from '../../utils/format'
import { longDate } from '../../utils/date'

type PaymentHistoryProps = {
  history: PaymentRecord[]
  loading: boolean
  error: string
  retry: () => void
}

export function PaymentHistory({ history, loading, error, retry }: PaymentHistoryProps) {
  return (
    <section className="payment-history" aria-label="Recent payment history" aria-busy={loading}>
      <h3>Recent payments</h3>
      {loading ? <p role="status">Loading payment history…</p>
        : error ? <div className="payment-history-error"><p role="alert">{error}</p><button className="secondary-button" type="button" onClick={retry}>Try again</button></div>
          : history.length === 0 ? <p>Payments you mark as paid will appear here.</p>
            : <ul>{history.map(record => (
              <li key={record.id}>
                <div><strong>{money(record.amount)}</strong><span>Paid {longDate(record.paidOn)}</span></div>
                <small>Bill due {longDate(record.dueDate)} · {record.cycle.toLowerCase()}</small>
              </li>
            ))}</ul>}
      {!loading && !error && history.length === 50 && <p>Showing the latest 50 payments.</p>}
    </section>
  )
}

export function PaymentHistoryPanel({ subscriptionId, load }: { subscriptionId: string; load: PaymentHistoryLoader }) {
  return <PaymentHistory {...usePaymentHistory(subscriptionId, load)} />
}
