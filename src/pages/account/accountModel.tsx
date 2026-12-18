import type { BillingPlan, BillingCycle } from '@/types'

export type PasswordField = 'current' | 'new' | 'confirm'
export const PASSWORD_MESSAGE_ID = 'password-change-message'

export type PendingPurchase =
  | { kind: 'plan'; plan: BillingPlan; cycle: BillingCycle }
  | { kind: 'credits'; credits: number; price: number }
  | null

export type AccountSettingsSection = 'all' | 'account' | 'billing'
