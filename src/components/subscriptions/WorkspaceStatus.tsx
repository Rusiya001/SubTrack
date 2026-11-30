import { Icon } from '../ui/Icon'

type WorkspaceStatusProps = { loading: boolean; error: string | null; onRetry: () => void }

export function WorkspaceStatus({ loading, error, onRetry }: WorkspaceStatusProps) {
  return (
    <section className="panel workspace-status" aria-busy={loading}>
      <span className="empty-workspace-icon"><Icon name="wallet" size={27} /></span>
      {loading ? (
        <div role="status"><h2>Getting your payments ready.</h2><p>Loading your saved subscriptions…</p></div>
      ) : (
        <div role="alert"><h2>Let’s try that again.</h2><p>{error || 'Your saved payments couldn’t be loaded.'}</p></div>
      )}
      {!loading && <button className="primary-button" onClick={onRetry}>Try again</button>}
    </section>
  )
}
