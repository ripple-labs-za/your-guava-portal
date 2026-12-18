import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { Link, useNavigate } from 'react-router'
import { AlertCircle, CheckCircle } from '@/components/ui/glyphs'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthFrame } from '@/components/AuthFrame'

type VerifyState = 'reading' | 'form' | 'verifying' | 'verified' | 'error'
type VerifyFailure = { response?: { status?: number; data?: { message?: unknown } } }

const ERROR_ID = 'verify-password-error'

export default function VerifyEmail() {
  const [state, setState] = useState<VerifyState>('reading')
  const [message, setMessage] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const generation = useRef(0)
  const signingIn = useRef<AbortController | null>(null)
  const auth = useAuth()
  const current = useRef(auth)
  useLayoutEffect(() => { current.current = auth }, [auth])
  const navigate = useNavigate()

  // Opening a new email link in this tab can change only the fragment. Replace
  // the old proof and ignore any earlier request that finishes after that.
  useLayoutEffect(() => {
    const capture = () => {
      const candidate = new URLSearchParams(window.location.hash.slice(1)).get('token')?.trim()
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
      signingIn.current?.abort()
      generation.current++
      setPassword('')
      setFormError(null)
      setToken(candidate || null)
      setMessage(candidate ? '' : 'This verification link is invalid or incomplete.')
      setState(candidate ? 'form' : 'error')
    }
    // StrictMode reattaches the effect after the original fragment was removed.
    if (!generation.current || window.location.hash) capture()
    window.addEventListener('hashchange', capture)
    return () => {
      signingIn.current?.abort()
      generation.current++
      window.removeEventListener('hashchange', capture)
    }
  }, [])

  // The server spends the link only when the password matches the sign-up (BE-02-T01), so a wrong password keeps the form.
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!token || state === 'verifying') return
    setFormError(null)
    const request = generation.current
    setState('verifying')
    try {
      const { status, data } = await api.post<{ message?: string; success?: boolean; email?: string }>('/auth/verify-email', { token, password })
      if (request !== generation.current) return
      setPassword('')
      setToken(null)
      const { user, isLoading, bootstrapError, login } = current.current
      if (status !== 201 || data?.success !== true) {
        setMessage('We could not confirm your email. Try signing in or request a new link.')
        setState('error')
        return
      }
      if (typeof data.email === 'string' && data.email.trim() && !user && !isLoading && !bootstrapError) {
        // The only password used here is the one just proved in this form.
        // No proof or password travels through the router or browser storage.
        const controller = new AbortController()
        signingIn.current = controller
        try {
          await login(data.email, password, controller.signal)
          if (request === generation.current) navigate('/today', { replace: true })
        } catch {
          if (request === generation.current) {
            navigate('/login', { replace: true, state: { verifiedEmail: data.email } })
          }
        }
        return
      }
      setState('verified')
      setMessage(data.message || 'Email verified. You can now sign in.')
    } catch (error) {
      if (request !== generation.current) return
      const response = (error as VerifyFailure)?.response
      const serverMessage = typeof response?.data?.message === 'string' ? response.data.message : null
      if (response?.status === 400 || response?.status === 401) {
        setState('form')
        setFormError(serverMessage || 'That password does not match this sign-up.')
        return
      }
      setPassword('')
      setState('error')
      setMessage(serverMessage || 'This verification link is invalid or has expired.')
    }
  }

  const showForm = state === 'form' || state === 'verifying'

  return (
    <AuthFrame>
      {state === 'reading' && (
        <p className="text-center text-sm text-muted" role="status">Opening your link...</p>
      )}
      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <h1 className="text-xl font-bold text-text">Finish creating your account</h1>
          <p className="text-sm leading-6 text-muted">
            Enter the password you chose when you signed up.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="verify-password">Password</Label>
            <Input
              id="verify-password"
              name="password"
              type="password"
              autoComplete="current-password"
              disabled={state === 'verifying'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? ERROR_ID : undefined}
              autoFocus
            />
          </div>
          {formError && (
            <p id={ERROR_ID} className="text-sm text-danger" role="alert">{formError}</p>
          )}
          <Button type="submit" className="w-full" disabled={state === 'verifying' || password.length === 0}>
            {state === 'verifying' ? 'Verifying...' : 'Verify and finish'}
          </Button>
        </form>
      )}
      {(state === 'verified' || state === 'error') && (
        <div className="text-center">
          <div className="mx-auto mb-5 flex justify-center">
            {state === 'verified'
              ? <CheckCircle className="h-6 w-6 text-guava-green" />
              : <AlertCircle className="h-6 w-6 text-danger" />}
          </div>
          <h1 className="text-xl font-bold text-text">{state === 'verified' ? 'Email verified' : 'Verification failed'}</h1>
          <p className="mt-3 text-sm leading-6 text-muted" role={state === 'error' ? 'alert' : 'status'}>{message}</p>
          {state === 'error' && (
            <Button asChild className="mt-6 w-full">
              <Link to="/login?resend=1">Resend verification email</Link>
            </Button>
          )}
          <div className="mt-6 flex justify-center gap-4 text-sm">
            <Link className="text-guava-green hover:underline" to="/login">
              {state === 'verified' ? 'Continue to sign in' : 'Back to sign in'}
            </Link>
          </div>
        </div>
      )}
    </AuthFrame>
  )
}
