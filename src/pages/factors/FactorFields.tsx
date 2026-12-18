import { useEffect, useId, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle } from '@/components/ui/glyphs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ForecastFactorEntitlement } from '@/types'
import { type Notice } from '@/pages/factors/factorLabels'
import { formatPlanName } from '@/pages/factors/factorAvailability'

/**
 * Feedback for saving factor rules, adding events and refused plan upgrades.
 *
 * Always mounted, so assistive tech has a live region to observe rather than
 * one that appears already-populated and is never announced. Errors do not
 * self-dismiss: the 402 naming the plan is the only explanation an owner gets
 * for a change that did not stick, and it used to vanish after four seconds.
 */
export function NoticeBanner({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  return (
    <div aria-live="polite" aria-atomic="true">
      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm',
            notice.type === 'success'
              ? 'border-guava-green/20 bg-guava-green/10 text-guava-green'
              : 'border-danger/30 bg-danger/10 text-danger'
          )}
        >
          {notice.type === 'success' ? (
            <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{notice.message}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="shrink-0 rounded px-1 text-xs underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}

export function ToggleRow({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label htmlFor={id} className={cn(
      'flex items-center justify-between gap-3 rounded-lg border border-border bg-sheet px-3 py-2.5',
      disabled && 'opacity-55'
    )}>
      <span className="text-sm font-medium text-text">{label}</span>
      <input
        id={id}
        aria-label={label}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-guava-green"
      />
    </label>
  )
}

/**
 * A percentage field that survives being typed into.
 *
 * `<input type="number">` reports `""` for any partially-typed value — a lone
 * `"-"` included — and `Number("") === 0` is finite, so committing on every
 * keystroke wrote 0 into settings and re-rendered the field as `0`, erasing
 * the minus sign the operator had just typed. Half the factor rules are
 * negative by default (rain -10, hot-day coffee -10, load shedding -8/-22/-40),
 * so an owner literally could not enter one with the keyboard: they ended up
 * saving 0% (rain no longer suppresses anything) or +15 after retyping the
 * digits, and nothing on screen said the forecast had changed shape.
 *
 * Keystrokes live here as text; only a complete number reaches settings, and
 * the field's own min/max are enforced on blur rather than being decorative.
 */
export function NumberField({
  id,
  label,
  value,
  onChange,
  min = -90,
  max = 200,
  suffix = '%',
  disabled = false,
}: {
  id: string
  label: string
  value: number
  onChange: (value: string) => void
  min?: number
  max?: number
  suffix?: string
  disabled?: boolean
}) {
  const [draft, setDraft] = useState(() => String(value))

  // Adopt the committed value only when it genuinely differs from what is in
  // the box — a load, a save, or Reset Defaults — so an in-progress "-" is
  // never overwritten by the number it is on its way to replacing.
  useEffect(() => {
    setDraft((current) => (Number(current) === value && current.trim() !== '' ? current : String(value)))
  }, [value])

  const handleBlur = () => {
    const parsed = Number(draft)
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const clamped = Math.min(max, Math.max(min, parsed))
    if (clamped !== parsed) {
      setDraft(String(clamped))
      onChange(String(clamped))
    }
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          min={min}
          max={max}
          step={1}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value)
            onChange(event.target.value)
          }}
          onBlur={handleBlur}
          className="pr-10"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
          {suffix}
        </span>
      </div>
    </div>
  )
}

/** Whether a factor can act for this cafe now, from GET /forecasts/factors `status` (F-1). */
export interface FactorStatus {
  key: string
  state: 'connected' | 'built_in' | 'not_connected' | 'needs_location' | 'not_available' | 'locked'
  connected: boolean
  reason: string
}

export const FACTOR_STATUS_BADGE: Partial<Record<FactorStatus['state'], string>> = {
  not_connected: 'Not connected',
  needs_location: 'Needs location',
  not_available: 'Not available in your country',
}

export function FactorRuleCard({
  title,
  icon,
  children,
  entitlement,
  status,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
  entitlement?: ForecastFactorEntitlement
  status?: FactorStatus
}) {
  const locked = entitlement && !entitlement.unlocked
  // A factor that cannot reach its data is said so plainly; it never reads as a live factor with no effect (F-1).
  const unavailable = !locked && status ? FACTOR_STATUS_BADGE[status.state] : undefined
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {icon}
            <CardTitle>{title}</CardTitle>
          </div>
          {locked && <Badge variant="secondary">{formatPlanName(entitlement.requiredPlan)}</Badge>}
          {unavailable && <Badge variant="warning">{unavailable}</Badge>}
        </div>
        {entitlement && (
          <CardDescription>
            {locked ? `Unlock on ${formatPlanName(entitlement.requiredPlan)}. ` : ''}{entitlement.summary}
          </CardDescription>
        )}
        {unavailable && status?.reason && (
          <p className="text-sm text-guava-yellow" data-factor-status={status.state}>
            {status.reason}. Forecasts leave this factor out until it is available.
          </p>
        )}
      </CardHeader>
      {/* Not dimmed as a whole: the disabled controls dim themselves, and the
          line explaining a lock has to stay readable (FB-014: 3.12:1). */}
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  )
}
