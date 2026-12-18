import type { ReactNode } from 'react'
import guava from '@/assets/guava-icon.png'

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="entry">
      <aside className="entry-window" aria-hidden="true">
        <img width="1024" height="1024" src="/art/studio/espresso.webp" fetchPriority="high" alt="" />
        <p>Know what to prep<br />before you <em>open.</em></p>
      </aside>
      <main>
        <div className="entry-mark">
          <img src={guava} alt="Your Guava" width="40" height="40" /><span aria-hidden="true">Your Guava</span>
        </div>
        {children}
      </main>
    </div>
  )
}
