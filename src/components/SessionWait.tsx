import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { AuthFrame } from '@/components/AuthFrame'

export function SessionWait({ retryAt }: { retryAt: number }) {
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000))
  const waiting = remaining > 0
  useEffect(() => {
    if (!waiting) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [waiting])
  return (
    <AuthFrame>
      <h1 className="text-xl font-semibold">Sign-in checks paused</h1>
      <p className="my-4 text-sm text-muted">Too many requests arrived at once. You can retry here without retyping your password.</p>
      <Button disabled={waiting} className="w-full" onClick={() => window.location.reload()}>
        {waiting ? 'Try again in ' + remaining + 's' : 'Try again'}
      </Button>
      <span role="status" className="sr-only">{waiting ? '' : 'You can retry now.'}</span>
    </AuthFrame>
  )
}
