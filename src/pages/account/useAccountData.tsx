import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import { publishBillingAccess } from '@/lib/billingEvents'
import { paymentOutcome, withoutPaymentParams, type NoticeOptions, type NoticeState, type NoticeTone, type PaymentIntent } from '@/lib/paymentOutcome'
import type { Account, BillingCycle } from '@/types'
import { type SaveState, type PaymentStatusResponse, PAYMENT_POLL_ATTEMPTS, PAYMENT_POLL_INTERVAL_MS } from '@/pages/account/checkout'
import { type PasswordField, type PendingPurchase, type AccountSettingsSection } from '@/pages/account/accountModel'

export function useAccountData({ section = 'all' }: { section?: AccountSettingsSection }) {
  const { user, isOwner, logout, updateCurrentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [account, setAccount] = useState<Account | null>(null)
  const [accountError, setAccountError] = useState(false)
  const [notice, setNotice] = useState<NoticeState>(null)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly')
  const [checkoutPlan, setCheckoutPlan] = useState<string | null>(null)
  const [isBuyingCredits, setIsBuyingCredits] = useState(false)
  const [profileName, setProfileName] = useState(user?.name ?? '')
  const [organizationName, setOrganizationName] = useState('')
  const [billingEmail, setBillingEmail] = useState(user?.email ?? '')
  const [profileState, setProfileState] = useState<SaveState>('idle')
  const [profileError, setProfileError] = useState<string | undefined>()
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordState, setPasswordState] = useState<SaveState>('idle')
  const [passwordError, setPasswordError] = useState<string | undefined>()
  const [invalidPasswordFields, setInvalidPasswordFields] = useState<Set<PasswordField>>(new Set())
  const planCheckoutRef = useRef<{ intent: string; key: string } | null>(null)
  const creditCheckoutRef = useRef<{ intent: string; key: string } | null>(null)
  const paymentQuery = searchParams.toString()

  const noticeTimerRef = useRef<number | null>(null)
  // `persist` keeps a notice on screen. A payment that has not resolved yet is
  // exactly the case where a four-second toast leaves the owner with no record
  // that anything happened — which is what drives a second attempt to pay.
  const showNotice = useCallback((type: NoticeTone, message: string, options?: NoticeOptions) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
      noticeTimerRef.current = null
    }
    setNotice({ type, message, action: options?.action, reference: options?.reference })
    if (!options?.persist) {
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice(null)
        noticeTimerRef.current = null
      }, 4000)
    }
  }, [])

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    },
    []
  )

  const hydrateAccount = useCallback(
    () => api
      .get<{ success: boolean; account: Account }>('/account')
      .then(({ data }) => {
        setAccountError(false)
        setAccount(data.account)
        publishBillingAccess(data.account.organization.billingAccess)
        setBillingCycle(data.account.organization.billingCycle || 'monthly')
        setProfileName(data.account.user.name)
        setOrganizationName(data.account.organization.name)
        setBillingEmail(data.account.organization.billingEmail || data.account.user.email)
      }),
    []
  )

  useEffect(() => {
    hydrateAccount()
      .catch(() => {
        setAccountError(true)
        setProfileName(user?.name ?? '')
        setBillingEmail(user?.email ?? '')
      })
  }, [hydrateAccount, user?.email, user?.name])

  useEffect(() => {
    const paymentHint = searchParams.get('payment')
    const reference = searchParams.get('reference')
    if (!paymentHint || (section !== 'all' && section !== 'billing')) return

    let cancelled = false
    let pollTimer: number | undefined
    let releaseWait: (() => void) | undefined
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        releaseWait = resolve
        pollTimer = window.setTimeout(resolve, ms)
      })

    // Only a settled outcome may erase the reference. Stripping it while the
    // gateway is still working leaves the owner on a page showing their old
    // plan, with no way to re-check what their money did.
    const clearPaymentParams = ({ billingResolved }: { billingResolved: boolean }) => {
      setSearchParams(withoutPaymentParams(searchParams, billingResolved), { replace: true })
    }

    const verifyPayment = async () => {
      if (!reference) {
        showNotice('error', 'Payment could not be verified because its reference is missing.')
        if (!cancelled) clearPaymentParams({ billingResolved: false })
        return
      }

      for (let attempt = 0; attempt < PAYMENT_POLL_ATTEMPTS; attempt += 1) {
        let payment: PaymentIntent | undefined
        try {
          const { data } = await api.get<PaymentStatusResponse>(`/account/payments/${encodeURIComponent(reference)}`)
          if (cancelled) return
          payment = data.payment
        } catch {
          if (cancelled) return
          showNotice(
            'error',
            'Payment status could not be verified. Nothing has been charged twice — refresh and check billing again before retrying.',
            { persist: true }
          )
          return
        }

        const status = payment?.status
        const outcome = paymentOutcome(status, payment?.kind, payment?.planChangeConflict)

        if (outcome.terminal) {
          if (status === 'paid') {
            await hydrateAccount().catch(() => undefined)
            if (cancelled) return
          }
          const keepReference = status === 'needs_attention' || status === 'reversed'
          showNotice(outcome.tone, outcome.message, { persist: keepReference, reference: keepReference ? reference : undefined })
          if (!keepReference) clearPaymentParams({ billingResolved: status === 'paid' })
          return
        }

        // Still settling: say so now, keep the reference, and re-check.
        showNotice(outcome.tone, outcome.message, { persist: true })
        if (attempt === PAYMENT_POLL_ATTEMPTS - 1) return
        await wait(PAYMENT_POLL_INTERVAL_MS)
        if (cancelled) return
      }
    }

    void verifyPayment()
    return () => {
      cancelled = true
      if (pollTimer !== undefined) window.clearTimeout(pollTimer)
      releaseWait?.()
    }
  }, [hydrateAccount, paymentQuery, section, searchParams, setSearchParams, showNotice])

  return {
    section, user, isOwner, logout, updateCurrentUser, searchParams, setSearchParams, account,
    setAccount, accountError, setAccountError, notice, setNotice, billingCycle, setBillingCycle,
    checkoutPlan, setCheckoutPlan, isBuyingCredits, setIsBuyingCredits, profileName,
    setProfileName, organizationName, setOrganizationName, billingEmail, setBillingEmail,
    profileState, setProfileState, profileError, setProfileError, isEditingProfile,
    setIsEditingProfile, pendingPurchase, setPendingPurchase, currentPassword,
    setCurrentPassword, newPassword, setNewPassword, confirmPassword, setConfirmPassword,
    passwordState, setPasswordState, passwordError, setPasswordError, invalidPasswordFields,
    setInvalidPasswordFields, planCheckoutRef, creditCheckoutRef, showNotice, hydrateAccount,
  } as const
}
