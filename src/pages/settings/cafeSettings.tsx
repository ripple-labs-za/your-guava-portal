import { type ComponentType } from 'react'
import { AlertCircle, Cable, CheckCircle, CircleUserRound, CreditCard, SlidersHorizontal, Store, Users } from '@/components/ui/glyphs'
import type { TradingHoursEntry } from '@/types'

export type SaveState = 'idle' | 'saving' | 'success' | 'error'

// Mirrors the Cafe model (required, minlength 2, maxlength 120).
export const CAFE_NAME_MIN = 2
export const CAFE_NAME_MAX = 120

export const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
/** Eight weeks: the same span the forecast engine reasons over by default. */
export const SALES_HINT_DAYS = 56

/**
 * Overnight trading (17:00–01:00) has no representation in the model: the
 * backend's normalizeTradingHours throws 400 on closeTime <= openTime too. Say
 * so, rather than letting the owner think they mistyped and keep fighting the
 * form. Until it is modelled, the honest answer is that it is unsupported.
 */
export const OVERNIGHT_UNSUPPORTED_HINT =
  'Closing time must be after opening time — overnight trading is not supported yet.'

export const invalidTradingDays = (entries: TradingHoursEntry[]) =>
  new Set(entries.filter((entry) => entry.isOpen && entry.closeTime <= entry.openTime).map((entry) => entry.dayOfWeek))

export const defaultTradingHours = (): TradingHoursEntry[] => [
  { dayOfWeek: 0, isOpen: false, openTime: '08:00', closeTime: '14:00' },
  { dayOfWeek: 1, isOpen: true, openTime: '07:00', closeTime: '17:00' },
  { dayOfWeek: 2, isOpen: true, openTime: '07:00', closeTime: '17:00' },
  { dayOfWeek: 3, isOpen: true, openTime: '07:00', closeTime: '17:00' },
  { dayOfWeek: 4, isOpen: true, openTime: '07:00', closeTime: '17:00' },
  { dayOfWeek: 5, isOpen: true, openTime: '07:00', closeTime: '17:00' },
  { dayOfWeek: 6, isOpen: true, openTime: '08:00', closeTime: '15:00' },
]

export const ensureWeek = (input?: TradingHoursEntry[]): TradingHoursEntry[] => {
  const fallback = defaultTradingHours()
  if (!Array.isArray(input)) return fallback
  return fallback.map((dayDefault) => {
    const provided = input.find((entry) => entry?.dayOfWeek === dayDefault.dayOfWeek)
    return provided
      ? {
          dayOfWeek: dayDefault.dayOfWeek,
          isOpen: provided.isOpen !== false,
          openTime: provided.openTime || dayDefault.openTime,
          closeTime: provided.closeTime || dayDefault.closeTime,
        }
      : dayDefault
  })
}

export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-muted text-xs uppercase tracking-wider font-medium">{label}</p>
      <p className="text-text text-sm font-medium [overflow-wrap:anywhere]">{value || '—'}</p>
    </div>
  )
}

export const formatTimeRange = (entry: TradingHoursEntry) => {
  if (!entry.isOpen) return 'Closed'
  return `${entry.openTime} – ${entry.closeTime}`
}

export function StatusBanner({ state, error }: { state: SaveState; error?: string }) {
  if (state === 'success') {
    return (
      <div className="flex items-center gap-2 bg-guava-green/10 border border-guava-green/20 rounded-lg px-3.5 py-2.5 text-sm text-guava-green" role="status">
        <CheckCircle className="w-4 h-4 shrink-0" />
        <span>Changes saved successfully.</span>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="flex items-center gap-2 bg-danger/10 border border-danger/30 rounded-lg px-3.5 py-2.5 text-sm text-danger" role="alert">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error ?? 'Failed to save. Please try again.'}</span>
      </div>
    )
  }

  return null
}

export interface LoadedSnapshot {
  cafeName: string
  cafeAddress: string
  cafeAddressLine2: string
  cafeSuburb: string
  cafeCity: string
  cafePostalCode: string
  cafeProvince: string
  cafeCountry: string
  cafeLatitude: string
  cafeLongitude: string
  cafeTimezone: string
  timezoneEditable: boolean
  tradingHours: TradingHoursEntry[]
  tradingHoursSaved: boolean
}

export const ZA_PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'Northern Cape',
  'North West',
  'Western Cape',
] as const

export type SettingsSectionId = 'general' | 'account' | 'billing' | 'prediction' | 'integrations' | 'team'

export interface SettingsSection {
  id: SettingsSectionId
  label: string
  description: string
  icon: ComponentType<{ className?: string }>
  ownerOnly?: boolean
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'general',
    label: 'General',
    description: 'Cafe details and trading hours',
    icon: Store,
  },
  {
    id: 'account',
    label: 'Account',
    description: 'Profile and organisation',
    icon: CircleUserRound,
  },
  {
    id: 'billing',
    label: 'Billing & usage',
    description: 'Plan, payment, and credits',
    icon: CreditCard,
  },
  {
    id: 'prediction',
    label: 'Prediction',
    description: 'Forecast factors workspace',
    icon: SlidersHorizontal,
  },
  {
    id: 'integrations',
    label: 'Integrations',
    description: 'Connected systems',
    icon: Cable,
  },
  {
    id: 'team',
    label: 'Team',
    description: 'Users and access',
    icon: Users,
    ownerOnly: true,
  },
]

export const isSettingsSectionId = (value: string | null): value is SettingsSectionId =>
  SETTINGS_SECTIONS.some((section) => section.id === value)
