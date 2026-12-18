import { useEffect } from 'react'
import api from '@/lib/api'
import { publishGuavaCredits } from '@/lib/creditEvents'
import { publishBillingAccess } from '@/lib/billingEvents'
import { NOT_CONFIRMED_MESSAGE, paymentOutcome } from '@/lib/paymentOutcome'
import { billingPageState, billingReadOnlyMessage } from '@/lib/billingAccess'
import { describeApiError, readApiError } from '@/lib/apiErrors'
import { planChangeNotice, pendingChangeSentence, planNameFor } from '@/lib/planChange'
import type { BillingPlan, BillingCycle } from '@/types'
import { type CheckoutResponse, type CreditPurchaseResponse, PREPARING_CHECKOUT_MESSAGE, isStillInitializing, formatRand, newPaymentIdempotencyKey } from '@/pages/account/checkout'
import { useAccountProfile } from '@/pages/account/useAccountProfile'
import { type AccountSettingsSection } from '@/pages/account/accountModel'

export function useCheckout(props: { section?: AccountSettingsSection }) {
  const state = useAccountProfile(props)
  const {
    section, isOwner, searchParams, setSearchParams, account, setAccount, billingCycle,
    setCheckoutPlan, setIsBuyingCredits, profileName, organizationName, billingEmail,
    isEditingProfile, pendingPurchase, planCheckoutRef, creditCheckoutRef, showNotice,
    hydrateAccount,
  } = state
  const showCheckoutRefusal = (err: unknown) => {
    const readOnly = billingReadOnlyMessage(err)
    if (readOnly) {
      showNotice('error', readOnly)
      return
    }
    const info = readApiError(err)
    const copy = describeApiError(info, { title: 'Could not start card checkout', body: 'Nothing was charged. Try again in a moment.' })
    // No response means the charge cannot be known, so the offline body (never "nothing was charged") under the checkout title.
    const title = info.offline ? 'Could not start card checkout' : copy.title
    showNotice('error', `${title}. ${copy.body}`, {
      persist: true,
      ...(copy.action.kind === 'link' ? { action: { label: copy.action.label, to: copy.action.to } } : {}),
    })
  }

  const handlePlanCheckout = async (plan: BillingPlan) => {
    setCheckoutPlan(plan.id)
    const intent = `${plan.id}:${billingCycle}`
    if (planCheckoutRef.current?.intent !== intent) {
      planCheckoutRef.current = { intent, key: newPaymentIdempotencyKey('plan') }
    }
    const idempotencyKey = planCheckoutRef.current.key
    try {
      const response = await api.post<CheckoutResponse>('/account/checkout', {
        plan: plan.id,
        billingCycle,
      }, {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
      const { data } = response

      if (data.checkout.redirectUrl) {
        showNotice('success', 'Opening secure card checkout...')
        window.location.assign(data.checkout.redirectUrl)
        return
      }

      if (isStillInitializing(response.status, data.checkout)) {
        // Deliberately before the `data.account` branch: a 202 carries the
        // account payload too, and it is the account *as it was*. Reading it as
        // proof of success told the owner "Growth plan activated" while the
        // gateway session did not yet exist. Keep the idempotency key so a
        // retry resumes this session rather than opening a second one.
        showNotice('info', PREPARING_CHECKOUT_MESSAGE, { persist: true })
        return
      }

      if (data.account && data.checkout.status === 'paid') {
        setAccount(data.account)
        publishBillingAccess(data.account.organization.billingAccess)
        if (searchParams.get('billing') === 'required' && data.account.organization.billingAccess?.allowed) {
          setSearchParams((current) => {
            const resolved = new URLSearchParams(current)
            resolved.delete('billing')
            return resolved
          }, { replace: true })
        }
        planCheckoutRef.current = null
        showNotice('success', data.checkout.planChange
          ? planChangeNotice(data.checkout.planChange, plan.name)
          : `${plan.name} payment confirmed.`)
      } else if (data.account) {
        setAccount(data.account)
        const outcome = paymentOutcome(data.checkout.status, 'plan', data.checkout.planChangeConflict)
        if (data.checkout.status === 'failed' || data.checkout.status === 'cancelled') planCheckoutRef.current = null
        showNotice(outcome.terminal ? outcome.tone : 'info', outcome.terminal ? outcome.message : NOT_CONFIRMED_MESSAGE,
          { persist: true, reference: data.checkout.reference })
      } else {
        showNotice('error', 'Secure checkout is still being prepared. Try again in a moment.')
      }
    } catch (err: any) {
      if (err?.response && err.response.status < 500 && err.response.status !== 408 && err.response.status !== 429) {
        planCheckoutRef.current = null
      }
      // checkout answers 409 { code: 'PLAN_LIMIT_EXCEEDED', message, capacity } at the top level of the body; the fix lives on Team.
      if (err?.response?.data?.code === 'PLAN_CHANGE_ALREADY_SCHEDULED') {
        const pending = err.response.data.pendingPlanChange
        if (pending) setAccount((current) => current ? { ...current, organization: { ...current.organization, pendingPlanChange: pending } } : current)
        else await hydrateAccount().catch(() => undefined)
        showNotice('info', 'A paid plan change is already scheduled. Its details are shown below.', { persist: true })
        return
      }
      if (err?.response?.data?.code === 'PLAN_LIMIT_EXCEEDED') {
        showNotice('error', err.response.data.message, { persist: true, action: { label: 'Open Team', to: '/team' } })
        return
      }
      showCheckoutRefusal(err)
    } finally {
      setCheckoutPlan(null)
    }
  }

  const handleBuyCredits = async (packCredits: number) => {
    setIsBuyingCredits(true)
    const intent = `credits:${packCredits}`
    if (creditCheckoutRef.current?.intent !== intent) {
      creditCheckoutRef.current = { intent, key: newPaymentIdempotencyKey('credits') }
    }
    const idempotencyKey = creditCheckoutRef.current.key
    try {
      const response = await api.post<CreditPurchaseResponse>(
        '/account/ai-credits',
        { credits: packCredits },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      )
      const { data } = response

      if (data.purchase.redirectUrl) {
        showNotice('success', 'Opening secure card checkout...')
        window.location.assign(data.purchase.redirectUrl)
        return
      }

      if (isStillInitializing(response.status, data.purchase)) {
        showNotice('info', PREPARING_CHECKOUT_MESSAGE, { persist: true })
        return
      }

      if (data.account && data.purchase.status === 'paid') {
        setAccount(data.account)
        // The toolbar caches the credit balance for 30s, so without this the
        // header still shows the pre-purchase figure while this page shows the
        // new one — the same number disagreeing with itself on one screen.
        publishGuavaCredits(data.account.usage?.guavaCredits ?? data.account.usage?.aiCredits)
        creditCheckoutRef.current = null
        showNotice('success', `Added ${packCredits.toLocaleString('en-ZA')} Guava Credits to this billing period.`)
      } else if (data.account) {
        setAccount(data.account)
        const outcome = paymentOutcome(data.purchase.status, 'credits')
        if (data.purchase.status === 'failed' || data.purchase.status === 'cancelled') creditCheckoutRef.current = null
        showNotice(outcome.terminal ? outcome.tone : 'info', outcome.terminal ? outcome.message : NOT_CONFIRMED_MESSAGE,
          { persist: true, reference: data.purchase.reference })
      } else {
        showNotice('error', 'Secure checkout is still being prepared. Try again in a moment.')
      }
    } catch (err: any) {
      if (err?.response && err.response.status < 500 && err.response.status !== 408 && err.response.status !== 429) {
        creditCheckoutRef.current = null
      }
      showCheckoutRefusal(err)
    } finally {
      setIsBuyingCredits(false)
    }
  }

  const selectedPlan = account?.organization.plan || 'starter'
  const currentCycle: BillingCycle = account?.organization.billingCycle || 'monthly'
  const planChanges = account?.planChanges ?? []
  const pendingPlanChange = account?.organization.pendingPlanChange ?? null
  const currentPlanName = planNameFor(account?.plans, selectedPlan)
  const pendingNotice = pendingPlanChange
    ? pendingChangeSentence(pendingPlanChange, currentPlanName, planNameFor(account?.plans, pendingPlanChange.plan), isOwner)
    : null
  const { access, renewable, trialing, periodSummary, graceHeading, graceDetail, statusLabel } = billingPageState(account?.organization, isOwner)

  // Billing guidance follows the server's current access, including visits without a redirect flag.
  const billingRequired = access?.allowed === false
  const credits = account?.usage.guavaCredits ?? account?.usage.aiCredits
  const creditTotal = credits ? credits.included + credits.bonus : 0
  // Pack sizes offered by the organisation's current plan.
  const offeredPacks =
    (account?.plans || []).find((plan) => plan.id === account?.organization?.plan)?.creditPackOptions ?? []
  const currentPlanPacks = Array.isArray(offeredPacks) ? offeredPacks.filter((pack) =>
    Number.isSafeInteger(pack?.credits) && pack.credits > 0 && Number.isFinite(pack.price) && pack.price > 0
  ) : []
  const creditLedger = account?.usage.creditLedger
  const showAccountSection = section === 'all' || section === 'account'
  const showBillingSection = section === 'all' || section === 'billing'

  const confirmPurchaseLabel = (() => {
    if (!pendingPurchase) return 'Confirm'
    const amount =
      pendingPurchase.kind === 'plan'
        ? pendingPurchase.cycle === 'annual'
          ? pendingPurchase.plan.priceAnnual
          : pendingPurchase.plan.priceMonthly
        : pendingPurchase.price
    return amount > 0 ? `Confirm and pay ${formatRand(amount)}` : 'Confirm and pay at checkout'
  })()

  // The cafe switcher in the sidebar calls window.location.reload(), so an
  // owner half-way through retyping their organisation details can lose the lot
  // to one click. Only beforeunload can intercept that.
  const isProfileDirty =
    isEditingProfile &&
    Boolean(
      account &&
        (profileName !== account.user.name ||
          (isOwner &&
            (organizationName !== account.organization.name ||
              billingEmail !== (account.organization.billingEmail || account.user.email))))
    )

  useEffect(() => {
    if (!isProfileDirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isProfileDirty])

  return {
    ...state, handlePlanCheckout, handleBuyCredits, selectedPlan, currentCycle, planChanges,
    pendingPlanChange, currentPlanName, pendingNotice, access, renewable, trialing,
    periodSummary, graceHeading, graceDetail, statusLabel, billingRequired, credits,
    creditTotal, currentPlanPacks, creditLedger, showAccountSection, showBillingSection,
    confirmPurchaseLabel,
  } as const
}
