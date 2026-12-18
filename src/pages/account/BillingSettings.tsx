import { Sparkles, WalletCards } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { billingBadge } from '@/lib/billingAccess'
import { formatPlanChangeDate as formatDate } from '@/lib/planChange'
import { cardOnFileLabel } from '@/lib/billingProvider'
import { type useCheckout } from '@/pages/account/useCheckout'
import { formatRand } from '@/pages/account/checkout'
import { UsageMeter, PlanCard } from '@/pages/account/AccountFields'

export function BillingSettings({ model }: { model: ReturnType<typeof useCheckout> }) {
  const {
    isOwner, account, billingCycle, setBillingCycle, checkoutPlan, isBuyingCredits,
    setPendingPurchase, selectedPlan, currentCycle, pendingPlanChange, pendingNotice, access,
    renewable, trialing, periodSummary, graceHeading, graceDetail, statusLabel, billingRequired,
    credits, creditTotal, currentPlanPacks, creditLedger, showBillingSection,
  } = model
  return (
    <>
      {/* Arrived here from a 402 on some other page: say why, so landing on
          Billing without warning does not read as a random redirect. */}
      {showBillingSection && billingRequired && access?.status !== 'grace' && (
        <div
          role="alert"
          className="rounded-lg border border-guava-red/30 bg-guava-red/10 px-4 py-3"
        >
          <p className="text-sm font-medium text-text">Your billing period has ended</p>
          <p className="mt-1 text-sm text-muted">
            Forecasts, analytics and imports are paused until payment is up to date.
            Your data is safe and returns as soon as billing resumes.
          </p>
        </div>
      )}

      {showBillingSection && access?.status === 'grace' && (
        <div role="alert" className="rounded-lg border border-guava-red/30 bg-guava-red/10 px-4 py-3">
          <p className="text-sm font-medium text-text">{graceHeading}</p>
          <p className="mt-1 text-sm text-muted">{graceDetail}</p>
        </div>
      )}
      {showBillingSection && <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <WalletCards className="w-4 h-4 text-guava-red-text" />
                <CardTitle>Billing and Usage</CardTitle>
              </div>
              {periodSummary && <p className="text-muted text-xs mt-1">{periodSummary}</p>}
            </div>
            {account && (
              <div className="flex flex-wrap gap-2">
                <Badge variant={billingBadge(account.organization).tone}>{statusLabel}</Badge>
                <Badge variant="secondary">{account.organization.plan} plan</Badge>
                {isOwner && account.organization.paymentMethod && (
                  <Badge variant="outline">{cardOnFileLabel(account.organization.paymentMethod)}</Badge>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="usage-summary">
            <div className="min-w-0">
              <p className="text-muted text-sm">Seats</p>
              <p className="text-text text-2xl font-semibold mt-2">
                {account ? `${account.usage.seats.used}/${account.usage.seats.included}` : '—'}
              </p>
              {!!account?.usage.seats.pending && (
                <p className="text-muted text-xs mt-1">{account.usage.seats.active ?? 0} active, {account.usage.seats.pending} invited</p>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-muted text-sm">Locations</p>
              <p className="text-text text-2xl font-semibold mt-2">
                {account ? `${account.usage.locations.used}/${account.usage.locations.included}` : '—'}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-muted text-sm">Guava Credits</p>
              <p className="text-text text-2xl font-semibold mt-2">{account ? credits?.available ?? 0 : '—'}</p>
            </div>
          </div>

          <UsageMeter label="Guava Credit usage this period" used={credits?.used ?? 0} total={creditTotal} />
          <div className="flex flex-wrap gap-2">
            {/* The plan offers several pack sizes at different rates; the UI
                previously hard-coded the smallest, so larger, better-value
                packs were unreachable. */}
            {(currentPlanPacks.length > 0
              ? currentPlanPacks
              : [{ credits: 500, price: 0 }]
            ).map((pack) => (
              <Button
                key={pack.credits}
                type="button"
                variant="secondary"
                onClick={() => setPendingPurchase({ kind: 'credits', credits: pack.credits, price: pack.price })}
                disabled={!isOwner || isBuyingCredits || Boolean(access?.readOnly)}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isBuyingCredits
                  ? 'Opening checkout...'
                  : `${pack.credits.toLocaleString('en-ZA')} credits${pack.price ? ` · ${formatRand(pack.price)}` : ''}`}
              </Button>
            ))}
            <p className="text-muted text-xs flex items-center">
              Included credits reset on {formatDate(credits?.resetAt)}. Bonus credits stay until used.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-border bg-sheet p-4">
              <h3 className="text-sm font-semibold text-text">Credit usage by feature</h3>
              <div className="mt-3 space-y-2">
                {(creditLedger?.byFeature || []).length === 0 ? (
                  <p className="text-sm text-muted">No metered usage yet this period.</p>
                ) : (
                  creditLedger?.byFeature.map((row) => (
                    <div key={row.featureKey} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-muted">{row.label}</span>
                      <span className="font-semibold text-text">{row.credits}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-sheet p-4">
              <h3 className="text-sm font-semibold text-text">Recent credit activity</h3>
              <div className="mt-3 space-y-2">
                {(creditLedger?.recent || []).length === 0 ? (
                  <p className="text-sm text-muted">Credit activity will appear here as AI tools run.</p>
                ) : (
                  creditLedger?.recent.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate text-muted">{entry.label}</span>
                        <span className="block text-xs text-muted">{formatDate(entry.createdAt)}</span>
                      </span>
                      <span className="font-semibold text-text">{entry.credits}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-text font-semibold">Plans and card checkout</h3>
              <p className="text-muted text-sm">Pay securely by card through hosted checkout.</p>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-sheet p-1 w-fit">
              {(['monthly', 'annual'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={
                    billingCycle === cycle
                      ? 'px-3 py-1.5 rounded-md bg-guava-red text-white text-xs font-medium'
                      : 'px-3 py-1.5 rounded-md text-muted text-xs font-medium hover:text-text'
                  }
                >
                  {cycle === 'annual' ? 'Annual' : 'Monthly'}
                </button>
              ))}
            </div>
          </div>

          {pendingNotice && (
            <div role="status" className="rounded-lg border border-border bg-sheet px-4 py-3 text-sm">
              <p className="font-medium text-text">
                {pendingNotice.title}
              </p>
              <p className="mt-1 text-muted">
                {pendingNotice.body}
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {(isOwner ? account?.plans || [] : []).map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                isCurrentPlan={selectedPlan === plan.id}
                isCurrentCycle={currentCycle === billingCycle}
                cycle={billingCycle}
                renewable={renewable}
                trialing={trialing}
                onSelect={() => setPendingPurchase({ kind: 'plan', plan, cycle: billingCycle })}
                // Every card, not just the one in flight. Disabling only the
                // clicked card let a second click on a different plan mint a
                // fresh idempotency key and open a second live PaymentSession.
                disabled={!isOwner || checkoutPlan !== null || pendingPlanChange !== null}
              />
            ))}
          </div>
          {!isOwner && <p className="text-muted text-xs">Only the account owner can change billing.</p>}
        </CardContent>
      </Card>}
    </>
  )
}
