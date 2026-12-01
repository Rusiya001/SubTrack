import type { Subscription } from '../types/subscription'
import type { PaymentRecord } from '../types/payment'
import type { SubscriptionRepository } from '../types/subscriptionRepository'
import type { LocalSubscriptionImport } from './localSubscriptionImport'
import { createDemoSubscriptions } from '../data/demoSubscriptions'
import { dateKey, today } from '../utils/date'
import { nextBillingCycle } from './billing'

type StoreOptions = { demoOnly?: boolean; migration?: LocalSubscriptionImport }

export type SubscriptionsSnapshot = {
  subscriptions: Subscription[]
  isDemo: boolean
  hasLoaded: boolean
  loading: boolean
  error: string | null
  saving: boolean
  importing: boolean
  pendingImportCount: number
}

export function createSubscriptionsStore(repository?: SubscriptionRepository, options: StoreOptions = {}) {
  let personal: Subscription[] = []
  let demo: Subscription[] | null = options.demoOnly ? createDemoSubscriptions() : null
  let demoPayments: PaymentRecord[] = []
  let hasLoaded = !repository
  let loading = Boolean(repository)
  let error: string | null = null
  let saving = false
  let importing = false
  let pendingImportCount = repository ? options.migration?.load().length ?? 0 : 0
  let loadVersion = 0
  let loadController: AbortController | null = null
  const listeners = new Set<() => void>()

  function getState(): SubscriptionsSnapshot {
    return {
      subscriptions: demo ?? personal, isDemo: demo !== null,
      hasLoaded: demo !== null || hasLoaded, loading: demo === null && loading,
      error: demo === null ? error : null, saving: demo === null && saving,
      importing: demo === null && importing, pendingImportCount: demo === null ? pendingImportCount : 0,
    }
  }
  let snapshot = getState()
  function emit() { snapshot = getState(); listeners.forEach(listener => listener()) }
  function replace(items: Subscription[], item: Subscription) {
    return items.some(value => value.id === item.id)
      ? items.map(value => value.id === item.id ? item : value) : [...items, item]
  }

  async function load(signal?: AbortSignal) {
    if (!repository || saving) return
    loadController?.abort()
    const controller = new AbortController()
    loadController = controller
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    const version = ++loadVersion
    loading = true
    error = null
    emit()
    try {
      const records = await repository.list(combined)
      if (version !== loadVersion || combined.aborted) return
      personal = records
      hasLoaded = true
    } catch (failure) {
      if (version !== loadVersion || combined.aborted) return
      error = failure instanceof Error ? failure.message : 'Your saved payments couldn’t be loaded. Please try again.'
    } finally {
      if (version === loadVersion) { loading = false; emit() }
    }
  }

  async function changePersonal<T>(operation: () => Promise<T>, commit: (value: T) => void) {
    if (!repository || !hasLoaded) throw new Error('Please load your saved payments before making changes.')
    if (saving) throw new Error('Another change is being saved. Please wait a moment.')
    ++loadVersion
    loadController?.abort()
    loading = false
    saving = true
    emit()
    try {
      const result = await operation()
      commit(result)
    } finally {
      saving = false
      emit()
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    load,
    startDemo() { demo = createDemoSubscriptions(); demoPayments = []; emit() },
    exitDemo() { demo = null; demoPayments = []; emit() },
    async saveSubscription(subscription: Subscription) {
      if (demo !== null) { demo = replace(demo, subscription); emit(); return }
      await changePersonal(
        () => repository!.save(subscription, personal.some(item => item.id === subscription.id)),
        saved => { personal = replace(personal, saved) },
      )
    },
    async deleteSubscription(id: string) {
      if (demo !== null) {
        demo = demo.filter(item => item.id !== id)
        demoPayments = demoPayments.filter(item => item.subscriptionId !== id)
        emit()
        return
      }
      await changePersonal(() => repository!.remove(id), () => { personal = personal.filter(item => item.id !== id) })
    },
    async markSubscriptionUsed(subscription: Subscription) {
      const date = dateKey(today())
      if (demo !== null) { demo = demo.map(item => item.id === subscription.id ? { ...item, lastUsed: date } : item); emit(); return }
      await changePersonal(() => repository!.markUsed(subscription.id, date), saved => { personal = replace(personal, saved) })
    },
    async paymentHistory(subscriptionId: string, signal?: AbortSignal) {
      if (demo !== null) return demoPayments.filter(item => item.subscriptionId === subscriptionId)
      if (!repository) return []
      return repository.paymentHistory(subscriptionId, signal)
    },
    async markSubscriptionPaid(subscription: Subscription) {
      if (demo !== null) {
        const current = demo.find(item => item.id === subscription.id)
        if (!current) throw new Error('This subscription is no longer available.')
        const recorded = demoPayments.some(item => item.subscriptionId === current.id && item.dueDate === subscription.nextDate && item.cycle === subscription.cycle)
        if (recorded && (current.nextDate !== subscription.nextDate || current.cycle !== subscription.cycle)) return current
        if (recorded) throw new Error('This billing period is already recorded. Check the next payment date.')
        if (current.nextDate !== subscription.nextDate || current.cycle !== subscription.cycle) throw new Error('The billing date or cycle changed. Close this dialog and refresh before recording the payment.')
        if (current.paused) throw new Error('Resume this subscription before recording a payment.')
        const next = nextBillingCycle(current, demoPayments.filter(item => item.subscriptionId === current.id))
        demoPayments.unshift({
          id: crypto.randomUUID(), subscriptionId: current.id, amount: current.amount, currency: 'LKR',
          cycle: current.cycle, dueDate: current.nextDate, paidOn: dateKey(today()),
          ...next, createdAt: new Date().toISOString(),
        })
        const updated = { ...current, nextDate: next.nextDate }
        demo = replace(demo, updated)
        emit()
        return updated
      }
      let confirmed: Subscription | undefined
      await changePersonal(() => repository!.markPaid(subscription), saved => {
        personal = replace(personal, saved)
        confirmed = saved
      })
      return confirmed!
    },
    async importLocalSubscriptions() {
      if (demo !== null || !options.migration || !repository) return
      if (saving || !hasLoaded) throw new Error('Please wait until your saved payments have loaded.')
      const records = options.migration.prepare()
      importing = true
      try {
        await changePersonal(async () => {
          await repository.importSubscriptions(records)
          const result = await repository.list()
          const ids = new Set(result.map(item => item.id))
          if (records.some(item => !ids.has(item.id))) throw new Error('Some payments could not be confirmed in your account. Your browser copy is still available; please retry.')
          return result
        }, saved => {
          personal = saved
          options.migration!.complete()
          pendingImportCount = 0
        })
      } finally {
        importing = false
        emit()
      }
    },
  }
}
