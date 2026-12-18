import { useState, useEffect, useRef } from 'react'
import { AlertTriangle } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'

// ── Confirmation ─────────────────────────────────────────────────────────────

export interface ConfirmRequest {
  title: string
  body: string
  confirmLabel: string
  dismissLabel?: string
  destructive: boolean
  onConfirm: () => Promise<void>
}

/**
 * Approving leave spends the balance straight away, and the owner can cancel an
 * approved request afterwards, which returns the days. A 28px icon button 4px
 * from its opposite is still not a proportionate control for spending someone's
 * leave, so the action is spelled out — who, what and how much — before it is
 * taken.
 */
export function ConfirmDialog({ request, onCancel }: { request: ConfirmRequest; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  // Focus the safe choice, never the destructive one: landing focus on Approve
  // is how a stray Enter spends someone's leave.
  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [busy, onCancel])

  async function confirm() {
    setBusy(true)
    try {
      await request.onConfirm()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leave-confirm-title"
        aria-describedby="leave-confirm-body"
        className="w-full max-w-md rounded-2xl border border-border bg-surface-2 p-6"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center">
            <AlertTriangle className="h-4.5 w-4.5 text-guava-yellow" />
          </div>
          <div className="min-w-0">
            <h2 id="leave-confirm-title" className="text-text text-base font-semibold">
              {request.title}
            </h2>
            <p id="leave-confirm-body" className="mt-2 text-sm leading-6 text-muted">
              {request.body}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={busy}>
            {request.dismissLabel ?? 'Cancel'}
          </Button>
          <Button
            variant={request.destructive ? 'destructive' : 'success'}
            onClick={confirm}
            disabled={busy}
          >
            {busy ? 'Working...' : request.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
