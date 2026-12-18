import type { ReactNode } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import guava from '@/assets/guava-icon.png'

export function AuthFrame({ children }: { children: ReactNode }) {
  // Select before mounting the image. WebKit can fetch a picture fallback
  // while React is still assembling its sources, downloading both crops.
  const narrow = useMediaQuery('(width < 56rem)')
  const short = useMediaQuery('(height < 40rem)')
  return (
    <div className="entry">
      {(!narrow || !short) && (
        <div className="entry-window" aria-hidden="true">
          <img
            src={narrow ? '/art/studio/coral-mobile.webp' : '/art/studio/coral-wide.webp'}
            width={narrow ? 1080 : 2160}
            height={narrow ? 540 : 1440}
            fetchPriority="high"
            alt=""
          />
        </div>
      )}
      <main>
        <div className="entry-mark">
          <img src={guava} alt="Your Guava" width="40" height="40" /><span aria-hidden="true">Your Guava</span>
        </div>
        {children}
      </main>
    </div>
  )
}
