import { Link } from 'react-router'
import { useState, useEffect, useCallback } from 'react'
import { AlertCircle } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import api from '@/lib/api'
import { type IntegrationsData, type Provider, PROVIDER_CONFIG, extractError } from '@/pages/integrations/providers'
import { ProviderCard } from '@/pages/integrations/ProviderCard'

// ── Page ──────────────────────────────────────────────────────────────────────

const EMPTY_STATE: IntegrationsData = {
  xero: { connected: false, connectedAt: null, lastSyncAt: null, lastSyncStatus: null, lastSyncError: null },
  quickbooks: { connected: false, connectedAt: null, lastSyncAt: null, lastSyncStatus: null, lastSyncError: null },
  sage: { connected: false, connectedAt: null, lastSyncAt: null, lastSyncStatus: null, lastSyncError: null },
}

export default function Integrations() {
  const [integrations, setIntegrations] = useState<IntegrationsData>(EMPTY_STATE)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const fetchIntegrations = useCallback(async () => {
    setLoadError(null)
    try {
      const { data } = await api.get<{ data: IntegrationsData }>('/integrations')
      setIntegrations({ ...EMPTY_STATE, ...data.data })
    } catch (err) {
      setLoadError(extractError(err, 'Could not load integration status.'))
      setIntegrations(EMPTY_STATE)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchIntegrations()
  }, [fetchIntegrations])

  return (
    <AppLayout title="Integrations">
      <div className="space-y-6">
        <section className="max-w-2xl space-y-4 rounded-3xl bg-surface p-6">
          <h2 className="text-xl font-semibold">Import sales from your till</h2>
          <p className="text-sm text-muted">Upload a sales file to update your forecast. Automatic accounting connections are still in development.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Button asChild><Link to="/data-health">Upload sales</Link></Button>
            <Link className="py-3 text-sm text-guava-green" to="/settings?section=integrations">Back to Settings</Link>
          </div>
        </section>
        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {loading ? (
          <p role="status" className="loading-feedback text-muted">Checking connections…</p>
        ) : Object.values(PROVIDER_CONFIG).every(config => config.comingSoon) ? (
          <details className="max-w-2xl rounded-2xl bg-surface px-6">
            <summary className="cursor-pointer py-4 text-sm font-medium">Planned connections</summary>
            <ul className="divide-y divide-border pb-2">
              {Object.values(PROVIDER_CONFIG).map(config => (
                <li key={config.name} className="flex justify-between py-3 text-sm">
                  <span>{config.name}</span><span className="text-muted">Coming soon</span>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(['xero', 'quickbooks', 'sage'] as Provider[]).map((p) => (
              <ProviderCard
                key={p}
                provider={p}
                state={integrations[p]}
                onRefresh={fetchIntegrations}
              />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
