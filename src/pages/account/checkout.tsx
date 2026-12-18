import { type PaymentIntent } from '@/lib/paymentOutcome'
import { secureRandomId } from '@/lib/idempotency'
import type { Account, BillingCycle } from '@/types'

export type SaveState = 'idle' | 'saving' | 'success' | 'error'
export type CheckoutResponse = { success: boolean; account?: Account; checkout: PaymentIntent }
export type CreditPurchaseResponse = { success: boolean; account?: Account; purchase: PaymentIntent & { credits: number } }
export type PaymentStatusResponse = { success: boolean; payment: PaymentIntent }

export const PAYMENT_POLL_ATTEMPTS = 4
export const PAYMENT_POLL_INTERVAL_MS = 4000

export const PREPARING_CHECKOUT_MESSAGE =
  'Secure checkout is still being prepared. Nothing has been charged. Try again in a moment — retrying resumes this same payment rather than starting a second one.'

/**
 * HTTP 202 PAYMENT_SESSION_INITIALIZING. The response is a 2xx, so axios
 * resolves it, and it carries an `account` object — which is why the portal
 * mistook it for a completed purchase.
 */
export const isStillInitializing = (httpStatus: number | undefined, intent: PaymentIntent) =>
  httpStatus === 202 ||
  intent.status === 'initializing' ||
  intent.initializationStatus === 'initializing'

export const formatRand = (value: number) => `R${value.toLocaleString('en-ZA')}`

export const CYCLE_UNIT: Record<BillingCycle, string> = { monthly: 'month', annual: 'year' }

export const newPaymentIdempotencyKey = (kind: 'plan' | 'credits') => {
  const entropy = secureRandomId()
  return `${kind}:${Date.now().toString(36)}:${entropy}`.slice(0, 160)
}
