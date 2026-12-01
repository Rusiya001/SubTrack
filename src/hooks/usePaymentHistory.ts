import { useEffect, useState } from 'react'
import type { PaymentHistoryLoader, PaymentRecord } from '../types/payment'

type HistoryResult = {
  subscriptionId: string
  load: PaymentHistoryLoader
  version: number
  history: PaymentRecord[]
  error: string
}

export function usePaymentHistory(subscriptionId: string, load: PaymentHistoryLoader) {
  const [result, setResult] = useState<HistoryResult | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function fetchHistory() {
      try {
        const history = await load(subscriptionId, controller.signal)
        if (!controller.signal.aborted) setResult({ subscriptionId, load, version, history, error: '' })
      } catch (failure) {
        if (!controller.signal.aborted) setResult({
          subscriptionId, load, version, history: [],
          error: failure instanceof Error ? failure.message : 'Payment history couldn’t be loaded.',
        })
      }
    }
    void fetchHistory()
    return () => controller.abort()
  }, [subscriptionId, load, version])

  const current = result?.subscriptionId === subscriptionId && result.load === load && result.version === version ? result : null
  return {
    history: current?.history ?? [], loading: current === null, error: current?.error ?? '',
    retry: () => setVersion(previous => previous + 1),
  }
}
