type WordmarkProps = { onHome?: () => void }

export function Wordmark({ onHome }: WordmarkProps) {
  return (
    <a
      href="/"
      className="wordmark"
      aria-label="SubTrack home"
      onClick={event => {
        if (onHome) { event.preventDefault(); onHome() }
      }}
    >
      <span className="logo-symbol"><span /><span /></span>
      subtrack<span className="logo-period">.</span>
    </a>
  )
}
