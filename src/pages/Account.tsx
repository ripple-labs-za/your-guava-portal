import { CreditCard } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AccountNotice } from '@/components/account/AccountNotice'
import { withoutPaymentParams } from '@/lib/paymentOutcome'
import { planChangeSentence, previewFor } from '@/lib/planChange'
import { gatewayCopy } from '@/lib/billingProvider'
import { useCheckout } from '@/pages/account/useCheckout'
import { type AccountSettingsSection } from '@/pages/account/accountModel'
import { ProfileSettings } from '@/pages/account/ProfileSettings'
import { BillingSettings } from '@/pages/account/BillingSettings'
import { formatRand, CYCLE_UNIT } from '@/pages/account/checkout'
import { ConfirmDialog } from '@/pages/account/ConfirmDialog'

export default function AccountPage() {
  return (
    <AppLayout title="Account">
      <AccountSettingsContent />
    </AppLayout>
  )
}
export function AccountSettingsContent(props: { section?: AccountSettingsSection }) {
  const model = useCheckout(props)
  const {
    searchParams, setSearchParams, account, accountError, setAccountError, notice, setNotice,
    checkoutPlan, isBuyingCredits, pendingPurchase, setPendingPurchase, hydrateAccount,
    handlePlanCheckout, handleBuyCredits, currentCycle, planChanges, currentPlanName,
    showBillingSection, confirmPurchaseLabel,
  } = model

  return (
      <div className="space-y-6">
        <AccountNotice notice={notice} onDismiss={() => {
          setNotice(null)
          setSearchParams(withoutPaymentParams(searchParams), { replace: true })
        }} />
        {accountError && (
          <div className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p className="text-sm text-danger">Account and billing details could not be loaded.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => hydrateAccount().catch(() => setAccountError(true))}>
              Try again
            </Button>
          </div>
        )}

        <ProfileSettings model={model} />

        <BillingSettings model={model} />

        <ConfirmDialog
          open={pendingPurchase !== null}
          title={pendingPurchase?.kind === 'credits' ? 'Confirm credit purchase' : 'Confirm plan change'}
          confirmLabel={confirmPurchaseLabel}
          busy={checkoutPlan !== null || isBuyingCredits}
          onCancel={() => setPendingPurchase(null)}
          onConfirm={() => {
            const purchase = pendingPurchase
            setPendingPurchase(null)
            if (!purchase) return
            if (purchase.kind === 'plan') void handlePlanCheckout(purchase.plan)
            else void handleBuyCredits(purchase.credits)
          }}
        >
          {pendingPurchase?.kind === 'plan' && (
            <>
              <p>
                Move to <span className="font-medium text-text">{pendingPurchase.plan.name}</span>, billed{' '}
                {pendingPurchase.cycle === 'annual' ? 'annually' : 'monthly'}.
              </p>
              <p>
                You will be charged{' '}
                <span className="font-medium text-text">
                  {formatRand(pendingPurchase.cycle === 'annual' ? pendingPurchase.plan.priceAnnual : pendingPurchase.plan.priceMonthly)}
                </span>{' '}
                now for one {CYCLE_UNIT[pendingPurchase.cycle]}. Nothing renews automatically; renew here before the period ends.
              </p>
              <p>
                {planChangeSentence(previewFor(planChanges, pendingPurchase.plan.id, pendingPurchase.cycle), pendingPurchase.plan.name, {
                  name: currentPlanName,
                  cycle: currentCycle,
                })}
              </p>
              <p>
                {pendingPurchase.plan.name} includes {pendingPurchase.plan.includedSeats} seats,{' '}
                {pendingPurchase.plan.includedLocations} locations and{' '}
                {pendingPurchase.plan.includedGuavaCredits ?? pendingPurchase.plan.includedAiCredits} Guava Credits.
              </p>
            </>
          )}
          {pendingPurchase?.kind === 'credits' && (
            <>
              <p>
                Add{' '}
                <span className="font-medium text-text">
                  {pendingPurchase.credits.toLocaleString('en-ZA')} Guava Credits
                </span>{' '}
                to this billing period.
              </p>
              <p>
                {pendingPurchase.price > 0 ? (
                  <>
                    You will be charged{' '}
                    <span className="font-medium text-text">{formatRand(pendingPurchase.price)}</span> now. This is a
                    one-off purchase, not a change to your plan.
                  </>
                ) : (
                  <>This pack has no price configured. You will be charged the amount shown at checkout.</>
                )}
              </p>
              <p>Purchased credits are non-refundable, and stay on the account until they are used.</p>
            </>
          )}
        </ConfirmDialog>

        {showBillingSection && <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-guava-green" />
              <CardTitle>Payment Gateway</CardTitle>
            </div>
            <CardDescription>
              {gatewayCopy(account?.billing?.provider)}
            </CardDescription>
          </CardHeader>
        </Card>}
      </div>
  )
}

export type { AccountSettingsSection } from './account/accountModel'
