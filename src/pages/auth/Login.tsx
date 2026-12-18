import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, Link } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AlertCircle, ArrowRight, CheckCircle } from '@/components/ui/glyphs'
import { AuthFrame } from '@/components/AuthFrame'
import api from '@/lib/api'
import { tabUserId } from '@/lib/tabUser'

const ERROR_ID = 'login-error'

export default function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const requestedPath = (location.state as { from?: unknown } | null)?.from
  const returnTo = typeof requestedPath === 'string' && requestedPath.startsWith('/') && !requestedPath.startsWith('//')
    ? requestedPath
    : '/today'

  const verifiedEmail = (location.state as { verifiedEmail?: unknown } | null)?.verifiedEmail
  const [email, setEmail] = useState(typeof verifiedEmail === 'string' ? verifiedEmail : '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Success has its own channel. Confirming a resend through `error` rendered
  // "your link has been sent" inside the red failure banner, which tells the
  // user the thing they asked for went wrong.
  const [notice, setNotice] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [needsVerification, setNeedsVerification] = useState(() => new URLSearchParams(location.search).get('resend') === '1')
  const [resending, setResending] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setNeedsVerification(false)
    setIsLoading(true)

    try {
      const fromUserId = (location.state as { fromUserId?: unknown } | null)?.fromUserId
      const previousUserId = typeof fromUserId === 'string' ? fromUserId : tabUserId()
      await login(email, password)
      // Older tabs predate the identity stamp. Their resource URLs cannot be attributed to the next person signing in.
      const sameUser = previousUserId === null ? !returnTo.startsWith('/uploads/') : previousUserId === tabUserId()
      navigate(sameUser ? returnTo : '/today', { replace: true })
    } catch (err: unknown) {
      const responseData =
        err &&
        typeof err === 'object' &&
        'response' in err &&
        err.response &&
        typeof err.response === 'object' &&
        'data' in err.response &&
        err.response.data &&
        typeof err.response.data === 'object'
          ? (err.response.data as { message?: string; code?: string })
          : null
      setNeedsVerification(responseData?.code === 'EMAIL_VERIFICATION_REQUIRED')
      if (
        err &&
        typeof err === 'object' &&
        'response' in err &&
        err.response &&
        typeof err.response === 'object' &&
        'data' in err.response &&
        err.response.data &&
        typeof err.response.data === 'object' &&
        'message' in err.response.data
      ) {
        setError(String((err.response.data as { message: string }).message))
      } else {
        setError('Invalid email or password. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  // A signup whose verification email never arrived has no User document at
  // all, so the API answers the owner's correct password with a plain 401
  // "Invalid credentials" and no code to branch on. The resend therefore cannot
  // wait to be offered -- it has to be reachable from the failure the owner
  // actually sees, which is an ordinary wrong-password message.
  const resendVerification = async () => {
    const address = email.trim()
    setNotice(null)
    if (!address) {
      setError('Enter your email address above, then ask for a new link.')
      return
    }
    setError(null)
    setResending(true)
    try {
      await api.post('/auth/resend-verification', { email: address })
      // Hedged deliberately: the endpoint answers the same 200 whether a pending
      // registration exists or the mail provider refused the send.
      setNotice(
        `If a signup for ${address} is still waiting to be verified, a fresh verification link has been sent. It expires 24 hours after it is issued — check your spam folder if it does not arrive within a few minutes.`
      )
    } catch {
      setError('Could not send the verification email just now. Please try again in a moment.')
    } finally {
      // Back to idle, not a permanent "sent" state: a second email failing to
      // arrive is exactly the situation this control exists for.
      setResending(false)
    }
  }

  return (
    <AuthFrame>
      <h1 className="text-text text-3xl font-semibold tracking-tight mb-1">{typeof verifiedEmail === 'string' ? 'Email verified' : 'Welcome back'}</h1>
      <p className="text-muted text-sm mb-6">Sign in to your portal</p>
      {user && (
        <p role="status" className="mb-6 text-sm text-text">
          You are signed in as {user.email}.{' '}
          <Link to="/today" className="text-guava-green underline underline-offset-2">Go to Today</Link>
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-danger/20 border border-danger/40 rounded-lg px-3.5 py-3 mb-5"
        >
          <AlertCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
          <p id={ERROR_ID} className="text-danger text-sm">{error}</p>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 bg-guava-green/10 border border-guava-green/20 rounded-lg px-3.5 py-3 mb-5"
        >
          <CheckCircle className="w-4 h-4 text-guava-green shrink-0 mt-0.5" />
          <p className="text-guava-green text-sm">{notice}</p>
        </div>
      )}
      {needsVerification && (
        <Button
          type="button"
          variant="outline"
          className="mb-5 w-full"
          onClick={resendVerification}
          disabled={resending}
        >
          {resending ? 'Sending...' : 'Resend verification email'}
        </Button>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="owner@yourcafe.co.za"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ERROR_ID : undefined}
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="inline-flex min-h-10 items-center text-sm text-brand hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ERROR_ID : undefined}
          />
        </div>

        <Button
          type="submit"
          className="w-full mt-2 bg-action hover:opacity-90 text-on-action"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-border border-t-white rounded-full animate-spin" />
              Signing in...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              Sign In
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>
      </form>

      {!needsVerification && (
        <p className="text-muted text-xs text-center mt-6">
          Didn't get your verification email?{' '}
          <button
            type="button"
            onClick={resendVerification}
            disabled={resending}
            className="text-brand hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Send it again'}
          </button>
        </p>
      )}

      <p className="text-muted text-xs text-center mt-3">
        Don't have an account?{' '}
        <Link to="/signup" className="text-brand hover:underline">Sign up</Link>
      </p>
    </AuthFrame>
  )
}
