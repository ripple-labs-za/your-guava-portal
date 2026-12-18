import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Routes, Route, Navigate, Link, useLocation, useNavigationType } from 'react-router'
import { AppLayout, PortalLayout, RouteFocusContext } from '@/components/layout/AppLayout'
import { SessionWait } from '@/components/SessionWait'
import { useAuth } from '@/hooks/useAuth'
import { WORKFORCE_ENABLED } from '@/lib/features'
import { tabUserId } from '@/lib/tabUser'

const Login = lazy(() => import('@/pages/auth/Login'))
const Signup = lazy(() => import('@/pages/auth/Signup'))
const AcceptInvite = lazy(() => import('@/pages/auth/AcceptInvite'))
const VerifyEmail = lazy(() => import('@/pages/auth/VerifyEmail'))
const ForgotPassword = lazy(() => import('@/pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('@/pages/auth/ResetPassword'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Connect = lazy(() => import('@/pages/Connect'))
const Insights = lazy(() => import('@/pages/Insights'))
const Settings = lazy(() => import('@/pages/Settings'))
const Forecasts = lazy(() => import('@/pages/Forecasts'))
const Factors = lazy(() => import('@/pages/Factors'))
const History = lazy(() => import('@/pages/History'))
const Team = lazy(() => import('@/pages/Team'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const MenuItems = lazy(() => import('@/pages/MenuItems'))
const UploadDetail = lazy(() => import('@/pages/UploadDetail'))
const Integrations = lazy(() => import('@/pages/Integrations'))
const IntegrationCallback = lazy(() => import('@/pages/IntegrationCallback'))
const Improvements = lazy(() => import('@/pages/Improvements'))

const workforcePages = WORKFORCE_ENABLED
  ? {
      Roster: lazy(() => import('@/pages/Roster')),
      Staff: lazy(() => import('@/pages/Staff')),
      Leave: lazy(() => import('@/pages/Leave')),
    }
  : null

function RouteFallback() {
  return (
    <div className='min-h-screen bg-canvas flex items-center justify-center' role='status'>
      <div className='loading-feedback flex flex-col items-center gap-4'>
        <div className='w-8 h-8 border-2 border-guava-red/30 border-t-guava-red rounded-full animate-spin' />
        <p className='text-muted text-sm'>Loading portal...</p>
      </div>
    </div>
  )
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading, bootstrapError, sessionRetryAt, signedOut } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="loading-feedback flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-guava-red/30 border-t-guava-red rounded-full animate-spin" />
          <p className="text-muted text-sm">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user && bootstrapError === 'rate-limited') return <SessionWait retryAt={sessionRetryAt ?? 0} />

  // The session could not be checked because nothing answered — not because the
  // visitor is signed out. Sending them to /login told a signed-in owner on bad
  // mobile data that they were logged out, so they retyped a password that was
  // never wrong and spent attempts against the login rate limit doing it. Their
  // refresh cookie is good for another seven days.
  if (!user && bootstrapError === 'unreachable') {
    return (
      <div className='min-h-screen bg-bg flex items-center justify-center px-6' role='alert'>
        <div className='w-full max-w-md rounded-xl border border-border bg-surface p-6 text-center'>
          <h1 className='text-lg font-semibold text-text'>Can't reach Your Guava</h1>
          <p className='mt-2 text-sm text-muted'>
            Your sign-in is still valid. The app just could not get an answer from the server.
            Check your connection and try again.
          </p>
          <button
            type='button'
            onClick={() => window.location.reload()}
            className='mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-guava-green-strong px-4 text-sm font-medium text-white hover:bg-guava-green-strong/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-guava-green'
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (!user) {
    // A deliberate Sign Out keeps no return page (UAT-14-S20): the next sign-in, perhaps someone else's, starts on Today.
    return <Navigate to='/login' replace state={signedOut ? undefined : { from: location.pathname + location.search, fromUserId: tabUserId() }} />
  }

  return <>{children}</>
}

function Portal() {
  const { user } = useAuth()
  // Nothing from a different login, organisation or location can survive a switch.
  const scope = JSON.stringify([user?.id, user?.orgId, user?.activeCafeId])
  return <ProtectedRoute><PortalLayout key={scope} /></ProtectedRoute>
}

/**
 * Owns the two things a route change owes a screen-reader or keyboard user:
 * a focus move into the new page's main region, and a polite announcement of
 * its title. It lives above <Routes> so it survives every navigation - the live
 * region has to be in the DOM before its text changes to be announced at all.
 */
export function RouteFocusProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const previousPathname = useRef(location.pathname)
  const [shouldFocusMain, setShouldFocusMain] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  useLayoutEffect(() => {
    if (previousPathname.current === location.pathname) return
    previousPathname.current = location.pathname
    // A `<Navigate replace>` off the entry URL ("/" -> "/today", or the catch-all
    // route) is still the first paint: there was nothing on screen to move focus
    // away from, so leave the landing position alone.
    if (navigationType === 'REPLACE' && !shouldFocusMain) return
    setShouldFocusMain(true)
  }, [location.pathname, navigationType, shouldFocusMain])

  const announcePage = useCallback((title: string) => setAnnouncement(title), [])
  const value = useMemo(() => ({ shouldFocusMain, announcePage }), [shouldFocusMain, announcePage])

  return (
    <RouteFocusContext.Provider value={value}>
      {children}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>
    </RouteFocusContext.Provider>
  )
}

export default function App() {
  return (
    <RouteFocusProvider>
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/accept-invite" element={<AcceptInvite />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/" element={<Navigate to="/today" replace />} />

      <Route path="/integrations/:provider/callback" element={<ProtectedRoute><IntegrationCallback /></ProtectedRoute>} />
      <Route element={<Portal />}>
        <Route path="/today" element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />

        <Route path="/planning" element={<Forecasts />} />
        <Route path="/forecasts" element={<Forecasts />} />
        <Route path="/planning/factors" element={<Factors />} />
        <Route path="/factors" element={<Factors />} />

        <Route path="/performance" element={<Analytics />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/history" element={<History />} />

        <Route path="/ask-guava" element={<Insights />} />
        <Route path="/insights" element={<Insights />} />

        <Route path="/data-health" element={<Connect />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/data-health/menu-items" element={<MenuItems />} />
        <Route path="/menu-items" element={<MenuItems />} />

        <Route path="/settings" element={<Settings />} />
        <Route path="/improvements" element={<Improvements />} />
        <Route path="/account" element={<Navigate to="/settings?section=account" replace />} />
        <Route path="/team" element={<Team />} />

        {workforcePages && (
          <>
            <Route path="/roster" element={<workforcePages.Roster />} />
            <Route path="/staff" element={<workforcePages.Staff />} />
            <Route path="/leave" element={<workforcePages.Leave />} />
          </>
        )}

        <Route path="/uploads/:id" element={<UploadDetail />} />

        <Route path="/integrations" element={<Integrations />} />

        <Route path="*" element={<AppLayout title="Page not found">
          <div className="rounded-lg border border-border bg-surface p-6">
            <p className="text-sm text-muted">This address does not match a page in Your Guava. Check the link, or go to Today to carry on.</p>
            <Link to="/today" className="mt-4 inline-flex rounded-lg bg-guava-green-strong px-4 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-guava-green">
              Go to Today
            </Link>
          </div>
        </AppLayout>} />
      </Route>
      </Routes>
    </Suspense>
    </RouteFocusProvider>
  )
}
