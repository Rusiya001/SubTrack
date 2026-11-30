import { developer } from '../../data/developer'

export function Footer() {
  return (
    <footer className="page-footer">
      <div className="developer-credit">
        <span>Developed by <strong>{developer.name}</strong></span>
        <ul className="developer-links" aria-label="Developer social profiles">
          {developer.profiles.map(profile => (
            <li key={profile.label}>
              <a href={profile.url} target="_blank" rel="noopener noreferrer">
                {profile.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <span>
        subtrack<span className="logo-period">.</span>
        <span className="footer-separator">·</span>LKR, Sri Lanka
      </span>
    </footer>
  )
}
