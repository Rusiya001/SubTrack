import { Icon } from '../ui/Icon'

type LocalImportBannerProps = {
  count: number
  busy: boolean
  importing: boolean
  onImport: () => void
  onDismiss: () => void
}

export function LocalImportBanner({ count, busy, importing, onImport, onDismiss }: LocalImportBannerProps) {
  return (
    <section className="local-import-banner" aria-label="Import payments from this device">
      <Icon name="layers" size={21} />
      <div>
        <strong>{count} payment{count !== 1 ? 's' : ''} saved on this device</strong>
        <p>Bring your earlier payments into your account to access them on other devices.</p>
      </div>
      <div className="local-import-actions">
        <button className="secondary-button" onClick={onDismiss} disabled={busy}>Later</button>
        <button className="primary-button" onClick={onImport} disabled={busy}>{importing ? 'Importing…' : 'Import payments'}</button>
      </div>
    </section>
  )
}
