import { AlertCircle, CheckCircle } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { BillingPlan, BillingCycle } from '@/types'
import { type SaveState, formatRand } from '@/pages/account/checkout'

export function StatusBanner({
  state,
  successMessage = 'Account details saved.',
  errorMessage = 'Failed to save account details.',
  messageId,
}: {
  state: SaveState
  successMessage?: string
  errorMessage?: string
  messageId?: string
}) {
  // Settings.tsx's StatusBanner has always carried these roles; this copy had
  // dropped them, so a screen-reader user changing their password submitted and
  // heard nothing at all.
  if (state === 'success') {
    return (
      <div
        role="status"
        id={messageId}
        className="flex items-center gap-2 bg-guava-green/10 border border-guava-green/20 rounded-lg px-3.5 py-2.5 text-sm text-guava-green"
      >
        <CheckCircle className="w-4 h-4 shrink-0" />
        <span>{successMessage}</span>
      </div>
    )
  }
  if (state === 'error') {
    return (
      <div
        role="alert"
        id={messageId}
        className="flex items-center gap-2 bg-danger/10 border border-danger/30 rounded-lg px-3.5 py-2.5 text-sm text-danger"
      >
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{errorMessage}</span>
      </div>
    )
  }
  return null
}

export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-muted text-xs uppercase tracking-wider font-medium">{label}</p>
      <p className="text-text text-sm font-medium">{value || '—'}</p>
    </div>
  )
}

export function UsageMeter({ label, used, total }: { label: string; used: number; total: number }) {
  const hasAllowance = total > 0
  const pct = hasAllowance ? Math.min(100, Math.round((used / total) * 100)) : 0
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">{label}</span>
        {/* A divide-by-zero guard used to leak into this label as a fabricated
            denominator: an account with no allowance read "0 / 1". */}
        <span className="text-text font-medium">
          {hasAllowance ? `${used} / ${total}` : 'No credit allowance on this plan'}
        </span>
      </div>
      <div className="h-2 rounded-full bg-sheet border border-border overflow-hidden">
        <div className="h-full bg-guava-red" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function PlanCard({
  plan,
  isCurrentPlan,
  isCurrentCycle,
  cycle,
  onSelect,
  disabled,
  renewable,
  trialing,
}: {
  plan: BillingPlan
  /** The organisation is on this plan tier, whatever the cycle. */
  isCurrentPlan: boolean
  /** The displayed cycle matches the one the organisation is billed on. */
  isCurrentCycle: boolean
  cycle: BillingCycle
  onSelect: () => void
  disabled: boolean
  renewable: boolean
  trialing: boolean
}) {
  const price = cycle === 'annual' ? plan.priceAnnual : plan.priceMonthly
  const includedCredits = plan.includedGuavaCredits ?? plan.includedAiCredits
  // "Active" means this exact plan *and* cycle. Deriving it from the plan id
  // alone disabled the only control that could move a Growth-monthly customer
  // to Growth-annual — the cheaper option the cycle toggle is advertising.
  const active = isCurrentPlan && isCurrentCycle
  const label = active
    ? trialing ? `Choose ${plan.name}` : renewable ? `Renew ${plan.name}` : 'Active plan'
    : isCurrentPlan
      ? `Switch to ${cycle === 'annual' ? 'annual' : 'monthly'}`
      : `Move to ${plan.name}`
  return (
    <div
      className={
        active
          ? 'flex flex-col gap-4 rounded-2xl border border-guava-green bg-sheet p-4'
          : 'flex flex-col gap-4 rounded-2xl border border-border bg-sheet p-4'
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-text font-semibold">{plan.name}</h4>
            {isCurrentPlan && <Badge variant="success">Current</Badge>}
          </div>
          <p className="text-muted text-sm mt-1">
            {plan.includedSeats} seats, {plan.includedLocations} locations, {includedCredits} Guava Credits
          </p>
        </div>
        <div className="tabular-nums">
          <p className="text-2xl font-semibold tracking-tight">{formatRand(price)}</p>
          <p className="text-muted text-xs">{cycle === 'annual' ? 'per year' : 'per month'}</p>
        </div>
      </div>
      <div className="space-y-1.5">
        {plan.features.slice(0, 4).map((feature) => (
          <div key={feature} className="flex items-center gap-2 text-xs text-muted">
            <CheckCircle className="w-3.5 h-3.5 text-guava-green" />
            <span>{feature}</span>
          </div>
        ))}
      </div>
      <Button type="button" variant={active && !renewable ? 'secondary' : 'default'} className="mt-auto w-full whitespace-normal" onClick={onSelect} disabled={disabled || (active && !renewable && !trialing)}>
        {label}
      </Button>
    </div>
  )
}
