import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router'
import { CheckCircle, AlertCircle } from '@/components/ui/glyphs'
import api from '@/lib/api'

type Phase = 'exchanging' | 'success' | 'error'
type CallbackPayload = Record<string, string>

const PROVIDER_DISPLAY: Record<string, string> = {
  xero: 'Xero',
  quickbooks: 'QuickBooks',
  sage: 'Sage Accounting',
}

export default function IntegrationCallback() {
  const { provider = '' } = useParams<{ provider: string }>()
  const navigate = useNavigate()

  const [phase, setPhase] = useState<Phase>('exchanging')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [callbackPayload, setCallbackPayload] = useState<CallbackPayload | null | undefined>(undefined)

  // Prevent double-invoke in React Strict Mode
  const called = useRef(false)
  const captured = useRef(false)

  const providerName = Object.prototype.hasOwnProperty.call(PROVIDER_DISPLAY, provider)
    ? PROVIDER_DISPLAY[provider] : provider

  // Authorization codes and state are short-lived secrets. Capture them before
  // paint and remove the full query string from browser history immediately.
  useLayoutEffect(() => {
    if (captured.current) return
    captured.current = true
    const searchParams = new URLSearchParams(window.location.search)
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const body: CallbackPayload = {}
    if (code) body.code = code
    if (state) body.state = state
    const realmId = searchParams.get('realmId')
    const tenantId = searchParams.get('tenantId')
    const businessId = searchParams.get('businessId') || searchParams.get('business_id')
    if (realmId) body.realmId = realmId
    if (tenantId) body.tenantId = tenantId
    if (businessId) body.businessId = businessId
    window.history.replaceState(window.history.state, '', window.location.pathname)
    setCallbackPayload(code && state ? body : null)
  }, [])

  useEffect(() => {
    if (callbackPayload === undefined) return
    if (called.current) return
    called.current = true

    if (!callbackPayload) {
      setErrorMsg('The connection link is incomplete. You can still import your sales file.')
      setPhase('error')
      return
    }

    if (!Object.prototype.hasOwnProperty.call(PROVIDER_DISPLAY, provider)) {
      setErrorMsg('Unknown provider')
      setPhase('error')
      return
    }

    api
      .post(`/integrations/${provider}/callback`, callbackPayload)
      .then(() => {
        setPhase('success')
        setTimeout(() => navigate('/integrations'), 1500)
      })
      .catch((err: unknown) => {
        let msg = 'Connection failed. Please try again.'
        if (err && typeof err === 'object' && 'response' in err) {
          const r = (err as { response?: { data?: { message?: string } } }).response
          if (r?.data?.message) msg = r.data.message
        }
        setErrorMsg(msg)
        setPhase('error')
      })
  }, [callbackPayload, navigate, provider])

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl bg-sheet border border-border p-8 text-center">
        {phase === 'exchanging' && (
          <>
            <div className="w-12 h-12 border-2 border-guava-red/30 border-t-guava-red rounded-full animate-spin mx-auto mb-4" />
            <p className="text-text font-semibold text-base">
              Connecting to {providerName}…
            </p>
            <p className="text-muted text-sm mt-1">Exchanging authorisation code</p>
          </>
        )}

        {phase === 'success' && (
          <>
            <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-6 h-6 text-guava-green" />
            </div>
            <p className="text-text font-semibold text-base">Connected</p>
            <p className="text-muted text-sm mt-1">
              {providerName} connected successfully. Redirecting…
            </p>
          </>
        )}

        {phase === 'error' && (
          <>
            <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 text-danger" />
            </div>
            <h1 className="text-text font-semibold text-base">Connection failed</h1>
            {errorMsg && (
              <p className="text-danger text-sm mt-2 break-words">{errorMsg}</p>
            )}
            <Link to="/data-health" className="mt-5 block py-2 text-sm text-guava-green">Upload sales instead</Link>
            <Link
              to="/integrations"
              className="inline-block mt-5 text-sm text-guava-red-text hover:underline"
            >
              Back to Integrations
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
