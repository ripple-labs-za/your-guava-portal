import { DialogArt } from '@/components/ui/DialogArt'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'

/**
 * Confirmation for the two money actions on this page. The dialog states the
 * amount and, for a plan, what D-019 does with the current period.
 *
 * Escape closes it, focus moves in on open
 * and returns to the trigger on close, and Tab is trapped between the two
 * buttons.
 */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  confirmLabel: string
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const titleId = 'confirm-purchase-title'

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    panel?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.stopPropagation()
        onCancel()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open, busy, onCancel])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 py-6">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="dialog-panel w-full max-w-lg rounded-xl border border-border bg-surface p-5 focus-visible:outline-none"
      >
        <h2 id={titleId} className="dialog-title text-text">
          <DialogArt name="payment" />
          {title}
        </h2>
        <div className="mt-3 space-y-2 text-sm leading-6 text-muted">{children}</div>
        <div className="dialog-actions mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy}>
            {busy ? 'Opening checkout...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
