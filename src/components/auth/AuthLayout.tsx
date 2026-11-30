import type { ReactNode } from 'react'
import { Footer } from '../layout/Footer'
import { Icon } from '../ui/Icon'
import { Wordmark } from '../ui/Wordmark'

type AuthLayoutProps = { children: ReactNode; onHome: () => void }

export function AuthLayout({ children, onHome }: AuthLayoutProps) {
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <Wordmark onHome={onHome} />
        <div className="auth-story-content">
          <span className="auth-story-eyebrow">LESS NOISE. MORE CLARITY.</span>
          <h2>Make space for<br />what matters.</h2>
          <p>One calm home for the little payments that add up. A little awareness goes a long way.</p>
          <div className="auth-orbit" aria-hidden="true">
            <span className="auth-orbit-ring ring-two" />
            <span className="auth-orbit-ring ring-one" />
            <span className="auth-orbit-center"><Icon name="wallet" size={38} /></span>
            <span className="auth-orbit-spark"><Icon name="sparkles" size={22} /></span>
            <span className="auth-orbit-check"><Icon name="check" size={20} /></span>
          </div>
          <div className="auth-story-note"><Icon name="layers" size={17} />Small payments. Bigger picture.</div>
        </div>
        <span className="auth-story-footer">A little more intentional.</span>
      </aside>
      <div className="auth-main">
        <div className="auth-top-note"><Icon name="sparkles" size={16} />YOUR MONEY, A LITTLE MORE MINDFUL</div>
        <main className="auth-content">{children}</main>
        <div className="auth-footer"><Footer /></div>
      </div>
    </div>
  )
}
