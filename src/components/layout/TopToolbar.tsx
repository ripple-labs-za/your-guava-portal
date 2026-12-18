import { PortalTour } from './PortalTour'
import { Appearance } from '@/components/ui/Appearance'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  Bell,
  ChevronDown,
  Loader2,
  LogOut,
  Lock,
  WalletCards,
} from '@/components/ui/glyphs'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import { billingToolbarCopy } from '@/lib/billingAccess'
import { formatBillingDate } from '@/lib/date'
import { cachedCreditBalance, cacheCreditBalance, clearCreditBalanceCache, type CreditBalance } from '@/lib/creditBalanceCache'
import { GUAVA_BILLING_READ_ONLY_EVENT, type BillingReadOnlyDetail } from '@/lib/billingEvents'
import {
  GUAVA_CREDITS_UPDATED_EVENT,
  type GuavaCreditSnapshot,
} from '@/lib/creditEvents'
import { cn } from '@/lib/utils'

type OpenMenu = 'notifications' | 'user' | null
const USE_CREDIT_CACHE = import.meta.env.MODE !== 'test'

const formatCompactNumber = (value?: number) => {
  if (typeof value !== 'number') return '...'
  return value.toLocaleString('en-ZA')
}

const initialsFor = (name?: string | null, email?: string | null) => {
  const source = (name || email || 'User').trim()
  const words = source.includes('@') ? [source[0]] : source.split(/\s+/)
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join('')
}

export function TopToolbar() {
  const { user, logout, isOwner } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [tourOpen, setTourOpen] = useState(false)
  const accountButton = useRef<HTMLButtonElement>(null)
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const latestCreditSnapshotRef = useRef<GuavaCreditSnapshot | null>(null)
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const [credits, setCredits] = useState<CreditBalance | null>(null)
  const [readOnlyOverride, setReadOnlyOverride] = useState<BillingReadOnlyDetail | null>(null)

  useEffect(() => {
    const update = (event: Event) => setReadOnlyOverride((event as CustomEvent<BillingReadOnlyDetail>).detail)
    window.addEventListener(GUAVA_BILLING_READ_ONLY_EVENT, update)
    return () => window.removeEventListener(GUAVA_BILLING_READ_ONLY_EVENT, update)
  }, [])
  const [creditSnapshotOverride, setCreditSnapshotOverride] = useState<GuavaCreditSnapshot | null>(null)
  const [creditsLoading, setCreditsLoading] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    setReadOnlyOverride(null)
    setCreditSnapshotOverride(null)
    setCredits(null)
  }, [user?.orgId])

  useEffect(() => {
    setOpenMenu(null)
    setTourOpen(false)
    // Keep the last balance visible during a background refresh. Only a
    // credit event newer than this request may supersede its response.
    latestCreditSnapshotRef.current = null
    if (!user) {
      setCredits(null)
      return
    }
    let cancelled = false
    const orgId = user.orgId || null

    const cached = USE_CREDIT_CACHE ? cachedCreditBalance(orgId) : null
    if (cached) {
      setCreditSnapshotOverride(null)
      setCredits(cached)
      setCreditsLoading(false)
      return
    }

    setCreditsLoading(true)
    api
      .get<CreditBalance>('/account/credits')
      .then(({ data }) => {
        if (cancelled) return
        const latestSnapshot = latestCreditSnapshotRef.current
        const resolvedData = latestSnapshot
          ? {
              ...data,
              credits: {
                ...data.credits,
                ...latestSnapshot,
              },
            }
          : data
        if (USE_CREDIT_CACHE) {
          cacheCreditBalance(orgId, resolvedData)
        }
        setCreditSnapshotOverride(null)
        setCredits(resolvedData)
      })
      .catch(() => {
        if (!cancelled) setCredits(null)
      })
      .finally(() => {
        if (!cancelled) setCreditsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [pathname, user?.orgId])

  useEffect(() => {
    const updateCredits = (event: Event) => {
      const snapshot = (event as CustomEvent<GuavaCreditSnapshot>).detail
      if (!snapshot) return
      clearCreditBalanceCache()
      latestCreditSnapshotRef.current = snapshot
      setCreditSnapshotOverride(snapshot)
      setCredits((current) => {
        if (!current) return current
        return {
          ...current,
          credits: {
            ...current.credits,
            ...snapshot,
          },
        }
      })
    }

    window.addEventListener(GUAVA_CREDITS_UPDATED_EVENT, updateCredits)
    return () => window.removeEventListener(GUAVA_CREDITS_UPDATED_EVENT, updateCredits)
  }, [])

  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      if (!toolbarRef.current?.contains(event.target as Node)) {
        setOpenMenu(null)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null)
    }

    document.addEventListener('mousedown', closeMenus)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeMenus)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const goTo = (path: string) => {
    setOpenMenu(null)
    navigate(path)
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login')
    } finally {
      setLoggingOut(false)
      setOpenMenu(null)
    }
  }

  const availableCredits = creditSnapshotOverride?.available ?? credits?.credits?.available
  const access = credits?.organization?.billingAccess
  const readOnlyUntil = readOnlyOverride ? readOnlyOverride.graceEndsAt : access?.status === 'grace' ? access.graceEndsAt : null
  const lowCredits = typeof availableCredits === 'number' && availableCredits <= 100
  const notificationCount = lowCredits ? 1 : 0
  const initials = initialsFor(user?.name, user?.email)

  return (
    <div ref={toolbarRef} className="flex min-w-0 shrink-0 items-center justify-end gap-2">
      {readOnlyUntil && (
        <button type="button" onClick={() => goTo('/settings?section=billing')}
          className="flex h-8 flex-col items-center justify-center gap-0 rounded-lg border border-guava-red/40 bg-guava-red/10 px-2 text-xs leading-3 font-semibold text-guava-red-text sm:flex-row sm:gap-2 sm:px-3 sm:text-xs"
          aria-label={billingToolbarCopy(readOnlyUntil, isOwner)}>
          <Lock className="hidden h-4 w-4 shrink-0 sm:block" /><span className="whitespace-nowrap">Read-only</span><span className="hidden sm:inline">until</span><span className="whitespace-nowrap">{formatBillingDate(readOnlyUntil, true)}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => goTo('/settings?section=billing')}
        className={cn(
          'hidden sm:flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors',
          lowCredits
            ? 'border-guava-red/40 bg-guava-red/10 text-guava-red-text hover:bg-guava-red/15'
            : 'border-border bg-sheet text-text hover:border-rule hover:bg-surface-2'
        )}
        aria-label="Guava credits balance"
        title="Guava credits balance"
      >
        <WalletCards className="h-5 w-5 text-muted" />
        <span className="hidden text-muted md:inline">Credits</span>
        <span className="min-w-[3ch] text-right tabular-nums">{creditsLoading && availableCredits == null ? <span className="loading-feedback">…</span> : formatCompactNumber(availableCredits)}</span>
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'notifications' ? null : 'notifications')}
          className="relative flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:border-rule hover:bg-surface-2 hover:text-text"
          aria-label="Notifications"
          aria-expanded={openMenu === 'notifications'}
        >
          <Bell className="h-5 w-5" />
          {notificationCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-guava-red px-1 text-xs font-bold text-white">
              {notificationCount}
            </span>
          )}
        </button>

        {openMenu === 'notifications' && (
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] max-sm:-right-12 max-h-[75dvh] overflow-y-auto rounded-2xl border border-border bg-surface">
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-text">Notifications</p>
              <p className="text-xs text-muted">Account, usage, and data health alerts</p>
            </div>
            <div className="p-2">
              {lowCredits ? (
                <button
                  type="button"
                  onClick={() => goTo('/settings?section=billing')}
                  className="w-full rounded-lg border border-guava-red/30 bg-guava-red/10 p-3 text-left transition-colors hover:bg-guava-red/15"
                >
                  <p className="text-sm font-semibold text-guava-red-text">Credits running low</p>
                  <p className="mt-1 text-xs text-muted">
                    {formatCompactNumber(availableCredits)} Guava Credits available. Add credits before AI checks pause.
                  </p>
                </button>
              ) : (
                <div className="rounded-lg border border-border bg-sheet p-3">
                  <p className="text-sm font-semibold text-text">No unread notifications</p>
                  <p className="mt-1 text-xs text-muted">Usage, payment, and data health alerts will appear here.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'user' ? null : 'user')}
          className="flex h-11 items-center gap-1 rounded-full px-1 text-sm text-text transition-colors hover:border-rule hover:bg-surface-2"
          ref={accountButton}
          aria-label="Open user menu"
          aria-expanded={openMenu === 'user'}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-text">
            {initials}
          </span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:block" />
        </button>

        {openMenu === 'user' && (
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] max-h-[75dvh] overflow-y-auto rounded-2xl border border-border bg-surface">
            <div className="border-b border-border px-4 py-3">
              <p className="truncate text-sm font-semibold text-text">{user?.name || 'Your Guava user'}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>

            <button type="button" onClick={() => goTo('/settings?section=account')}
              className="flex w-full px-4 py-3 text-sm hover:bg-surface-2">
              Account settings
            </button>
            <button type="button" onClick={() => goTo('/settings?section=billing')}
              className="flex w-full justify-between px-4 py-3 text-sm hover:bg-surface-2">
              Credits <span>{creditsLoading ? '…' : formatCompactNumber(availableCredits)}</span>
            </button>
            <button type="button"
              onClick={() => {
                setOpenMenu(null)
                accountButton.current?.focus({ preventScroll: true })
                setTourOpen(true)
              }}
              className="flex w-full px-4 py-3 text-sm hover:bg-surface-2">
              Take a quick tour
            </button>
            <Appearance />
            <div className="p-2">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:opacity-60"
              >
                {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
      {tourOpen && (
        <PortalTour
          onDismiss={() => setTourOpen(false)}
          onVisit={path => { setTourOpen(false); goTo(path) }}
        />
      )}
    </div>
  )
}
