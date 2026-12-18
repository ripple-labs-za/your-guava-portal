import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AlertCircle, ArrowRight, CheckCircle } from '@/components/ui/glyphs'
import api from '@/lib/api'
import { AuthFrame } from '@/components/AuthFrame'
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH, PASSWORD_HELP_ID, ERROR_ID, SUPPORT_EMAIL, passwordBytes, registrationErrorPayload } from '@/components/auth/registration'
export default function Signup() {
  const { register, user } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [cafeName, setCafeName] = useState('')
  const [orgName, setOrgName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null)
  const [deliveryMode, setDeliveryMode] = useState<string | undefined>()
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (passwordBytes(password) > MAX_PASSWORD_BYTES) {
      setError(
        `Your password is longer than the ${MAX_PASSWORD_BYTES}-byte limit (roughly ${MAX_PASSWORD_BYTES} characters). Shorten it and try again.`
      )
      return
    }
    setIsLoading(true)
    const submittedEmail = email.trim().toLowerCase()
    try {
      const result = await register(submittedEmail, password, name, cafeName, orgName.trim() || undefined)
      setVerificationMessage(result.message)
      setDeliveryMode(result.deliveryMode)
      setPassword('')
      setPendingEmail(result.email?.trim().toLowerCase() || submittedEmail)
    } catch (err: unknown) {
      const payload = registrationErrorPayload(err)
      // The server answers every accepted address with the same 202 (BE-02-T01), so the only
      // error that still lands on the pending screen is a saved registration whose email failed.
      if (payload?.code === 'VERIFICATION_EMAIL_FAILED') {
        setVerificationMessage(
          payload.message || 'Your registration is pending. Request a fresh verification link below.'
        )
        setPassword('')
        setPendingEmail(payload.email?.trim().toLowerCase() || submittedEmail)
      } else if (payload?.message) {
        setError(payload.message)
      } else {
        setError('Could not create account. Please try again.')
      }
    } finally {
      setIsLoading(false)
      setVisible(false)
    }
  }

  const resendVerification = async () => {
    if (!pendingEmail) return
    setError(null)
    setResent(false)
    setResending(true)
    try {
      await api.post('/auth/resend-verification', { email: pendingEmail })
      setResent(true)
    } catch {
      setError('Could not resend the verification email. Please try again.')
    } finally {
      setResending(false)
    }
  }

  if (pendingEmail) {
    return (
      <AuthFrame>
        <div>
          <h1 className="text-xl font-bold text-text">Check your inbox</h1>
          <p className="mt-4 break-all font-medium text-text">{pendingEmail}</p>
          <button
            type="button"
            className="min-h-11 text-sm text-brand underline underline-offset-4"
            disabled={resending}
            onClick={() => {
              setPendingEmail(null)
              setResent(false)
              setError(null)
              setDeliveryMode(undefined)
              requestAnimationFrame(() => document.getElementById('email')?.focus())
            }}
          >
            Change email
          </button>
          <p className="mt-2 text-sm leading-6 text-muted">
            {verificationMessage || 'Open the verification link to finish creating your account.'}
          </p>
          {deliveryMode === 'console' && (
            <p className="mt-2 rounded-lg border border-border px-3 py-2 text-xs text-muted" role="note">
              Development mode: no email was sent. The link is in the server log when EMAIL_CONSOLE_LINKS is on.
            </p>
          )}
          <p className="mt-2 text-sm text-muted">
            Open the latest link and enter the password you just chose.
          </p>
          {/* The 24-hour window and the spam folder are the two things an owner
              needs when the link is slow, and neither was stated anywhere. */}
          <p className="mt-4 text-xs leading-5 text-muted">
            Links last 24 hours. Check spam before resending. We send up to 3 emails an hour.
          </p>
          {resent && (
            <div className="mt-5 flex items-start justify-center gap-2 text-left text-sm text-guava-green" role="status">
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {/* Hedged on purpose: resendVerification answers the same 200 when
                  the mail provider refused the send and the token was rolled back. */}
              <span>If your registration is still pending, a fresh link is on its way.</span>
            </div>
          )}
          {error && <p className="mt-5 text-sm text-danger" role="alert">{error}</p>}
          <Button className="mt-6 w-full" variant="outline" onClick={resendVerification} disabled={resending}>
            {resending ? 'Sending...' : 'Resend verification email'}
          </Button>
          <p className="mt-5 text-xs text-muted">
            Need help? Email{' '}
            <a
              className="text-guava-green underline underline-offset-2 hover:no-underline"
              href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Verification email not arriving')}`}
            >
              {SUPPORT_EMAIL}
            </a>.
          </p>
          <Link className="mt-5 inline-block text-sm text-brand hover:underline" to="/login">
            Back to sign in
          </Link>
        </div>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1 className="text-text text-3xl font-semibold tracking-tight mb-5">Create your account</h1>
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            name="name"
            type="text"
            placeholder="Jane Smith"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cafeName">Cafe name</Label>
          <Input
            id="cafeName"
            name="cafeName"
            type="text"
            placeholder="The Daily Grind"
            value={cafeName}
            onChange={(e) => setCafeName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            autoComplete="organization"
          />
        </div>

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
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              className="pr-20"
              id="password"
              name="password"
              type={visible ? 'text' : 'password'}
              placeholder="Choose a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              aria-describedby={PASSWORD_HELP_ID}
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-brand"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(value => !value)}
            >
              {visible ? 'Hide' : 'Show'}
            </button>
          </div>
          {/* Persistent, not a placeholder: the rule has to survive the
              first keystroke, and the byte ceiling was previously only
              ever stated by a rejection. */}
          <p id={PASSWORD_HELP_ID} className="text-muted text-xs">
            At least {MIN_PASSWORD_LENGTH} characters, up to {MAX_PASSWORD_BYTES} bytes
            (about {MAX_PASSWORD_BYTES} characters).
          </p>
        </div>

        <details className="text-sm text-muted">
          <summary className="cursor-pointer py-2">Part of a group?</summary>
          <Label htmlFor="orgName">Business or group name (optional)</Label>
          <Input
            id="orgName"
            name="orgName"
            type="text"
            placeholder="Only if you run more than one cafe"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            minLength={2}
            maxLength={120}
            autoComplete="organization"
            aria-describedby="signup-org-help"
          />
          <p id="signup-org-help" className="text-muted text-xs">
            Leave this blank and we'll use your cafe name.
          </p>
        </details>

        <Button
          type="submit"
          className="w-full mt-2 bg-action hover:opacity-90 text-on-action"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-border border-t-white rounded-full animate-spin" />
              Creating account...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              Create account
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>
      </form>

      <p className="text-muted text-xs text-center mt-6">
        Already have an account?{' '}
        <Link to="/login" className="text-brand hover:underline">Sign in</Link>
      </p>
    </AuthFrame>
  )
}
