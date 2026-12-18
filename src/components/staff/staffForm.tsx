import { useState, useEffect, useRef } from 'react'
import { AlertTriangle } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import type { StaffMember } from '@/types'

export const ROLE_OPTIONS = ['barista', 'kitchen', 'front', 'manager', 'other'] as const

// The backend's staffDto deletes hourlyRate for anyone who is not an owner, but
// the shared StaffMember type declares it required — so TypeScript never flagged
// the `R{staff.hourlyRate}/hr` that rendered as 'Rundefined/hr' on every card a
// manager saw. Guard at the value, since the type cannot be trusted here.
// (The type itself should become `hourlyRate?: number`; src/types is owned elsewhere.)
export function payRate(staff: StaffMember): number | null {
  return typeof staff.hourlyRate === 'number' && Number.isFinite(staff.hourlyRate)
    ? staff.hourlyRate
    : null
}

// A blank or unparseable rate used to collapse to 0 via `Number(x) || 0`, which
// the backend accepts — silently creating a hire at R0/hr, or zeroing an
// existing rate on save.
export function parseRate(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

export const RATE_REQUIRED_MESSAGE =
  'Enter an hourly rate. Leaving it blank would save this staff member at R0 an hour.'




export interface ConfirmRequest {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => Promise<void>
}

/**
 * GET /staff filters to isActive: true, so deactivating removes the person from
 * this page, the roster dropdown, the roster sidebar and the leave form on the
 * very next load — and no reactivate control exists anywhere in the portal.
 * A 28px unlabelled icon beside the edit pencil is not a proportionate control
 * for that.
 */
export function ConfirmDialog({ request, onCancel }: { request: ConfirmRequest; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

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
        aria-labelledby="staff-confirm-title"
        aria-describedby="staff-confirm-body"
        className="w-full max-w-md rounded-2xl border border-border bg-surface-2 p-6"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center">
            <AlertTriangle className="h-4.5 w-4.5 text-guava-yellow" />
          </div>
          <div className="min-w-0">
            <h2 id="staff-confirm-title" className="text-text text-base font-semibold">
              {request.title}
            </h2>
            <p id="staff-confirm-body" className="mt-2 text-sm leading-6 text-muted">
              {request.body}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={busy}>
            {busy ? 'Working...' : request.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
