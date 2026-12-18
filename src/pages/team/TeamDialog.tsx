import { DialogArt, type Illustration } from '@/components/ui/DialogArt'
import { useEffect, useRef } from 'react'
import { X } from '@/components/ui/glyphs'
import { cn } from '@/lib/utils'
import type { CafeBasic } from '@/types'

export const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * This component claimed `aria-modal="true"` while implementing none of the
 * behaviour that claim entails, and it backs every destructive flow on the page
 * — remove member, revoke invitation, transfer ownership. A keyboard user could
 * tab straight out of the ownership confirmation into the page behind the
 * overlay, and Escape did nothing. The pattern below mirrors DayDetailDrawer,
 * which already does this correctly elsewhere in the codebase.
 */
export function Dialog({
  open,
  title,
  art = 'apron',
  description,
  children,
  footer,
  onClose,
}: {
  open: boolean
  art?: Illustration
  title: string
  description?: string
  children: React.ReactNode
  footer: React.ReactNode
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  // Callers pass a fresh arrow function on every render. Depending on it
  // directly would re-run the effect on each keystroke, pulling focus back to
  // the first field mid-typing and restoring it to the trigger in between.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  // The trigger is recorded during the render that opens the dialog, while it still has focus. Recorded in the
  // effect, it was already a field inside the dialog that autofocused as it mounted, so closing returned focus to
  // a removed node and the keyboard user landed on the page body (UAT-09-S01).
  const wasOpenRef = useRef(false)
  const restoreRef = useRef<HTMLElement | null>(null)
  if (open && !wasOpenRef.current) restoreRef.current = document.activeElement as HTMLElement | null
  wasOpenRef.current = open

  useEffect(() => {
    if (!open) return
    const previouslyFocused = restoreRef.current
    const panel = panelRef.current
    // Keep a field that already took focus; otherwise the first form field, then the first control, then the panel,
    // so the user starts where they type and is never left on a trigger hidden behind the overlay.
    const alreadyInside = panel && document.activeElement && panel.contains(document.activeElement) && document.activeElement !== panel
    if (!alreadyInside) {
      const initial = panel?.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])')
        ?? panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      ;(initial ?? panel)?.focus()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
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
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 py-6">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="dialog-panel flex max-h-[calc(100vh-3rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface focus-visible:outline-none"
      >
        <div className="flex items-start gap-3 px-5 pt-5">
          <DialogArt name={art} />
          <div className="min-w-0 flex-1 self-center">
            <h2 className="text-lg leading-tight font-semibold text-text">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
            aria-label={`Close ${title}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        <div className="dialog-actions flex justify-end gap-2 px-5 pb-5">{footer}</div>
      </div>
    </div>
  )
}

export function CafeAccessPicker({
  cafes,
  selectedIds,
  onToggle,
}: {
  cafes: CafeBasic[]
  selectedIds: string[]
  onToggle: (cafeId: string) => void
}) {
  if (cafes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-sheet px-3 py-4 text-sm text-muted">
        No cafe locations yet.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {cafes.map((cafe) => {
        const checked = selectedIds.includes(cafe._id)
        return (
          <label
            key={cafe._id}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors',
              checked
                ? 'border-guava-red/50 bg-guava-red/10 text-text'
                : 'border-border bg-sheet text-muted hover:border-rule hover:text-text'
            )}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(cafe._id)}
              className="h-4 w-4 rounded border-rule bg-sheet text-guava-red-text focus:ring-guava-green focus:ring-offset-0"
            />
            <span className="truncate text-sm">{cafe.name}</span>
          </label>
        )
      })}
    </div>
  )
}

export function Initials({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-border text-sm font-semibold text-text">
      {initials || '?'}
    </div>
  )
}
