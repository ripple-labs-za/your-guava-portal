import { useState } from 'react'
import { CheckCircle, AlertCircle, RefreshCw, Plug } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import api from '@/lib/api'
import { formatZAR } from '@/lib/money'
import { type ProviderState, type Provider, type SyncResult, PROVIDER_CONFIG, formatDate, formatDateTime, extractError } from '@/pages/integrations/providers'
import { StatusPill, ConfirmDialog } from '@/pages/integrations/ProviderStatus'

// ── ProviderCard ──────────────────────────────────────────────────────────────

export function ProviderCard({
  provider,
  state,
  onRefresh,
}: {
  provider: Provider
  state: ProviderState
  onRefresh: () => void
}) {
  const cfg = PROVIDER_CONFIG[provider]

  const [syncing, setSyncing] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  const handleSync = async () => {
    setSyncing(true)
    setSyncResult(null)
    setSyncError(null)
    try {
      const { data } = await api.post<SyncResult>(`/integrations/${provider}/sync`)
      setSyncResult(data)
      onRefresh()
    } catch (err) {
      setSyncError(extractError(err, 'Sync failed.'))
    } finally {
      setSyncing(false)
    }
  }

  const handleDisconnect = async () => {
    setShowConfirm(false)
    setDisconnecting(true)
    setSyncResult(null)
    setSyncError(null)
    try {
      await api.post(`/integrations/${provider}/disconnect`)
      onRefresh()
    } catch (err) {
      setSyncError(extractError(err, 'Disconnect failed.'))
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <>
      {showConfirm && (
        <ConfirmDialog
          provider={cfg.name}
          onConfirm={handleDisconnect}
          onCancel={() => setShowConfirm(false)}
        />
      )}

      <div
        className={cn(
          'flex flex-col rounded-xl border bg-sheet p-5 gap-4',
          state.connected ? cfg.accentBorder : 'border-border'
        )}
      >
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Plug className="w-5 h-5 shrink-0 text-muted" />
              <h3 className="text-base font-semibold text-text">{cfg.name}</h3>
            </div>
            <p className="text-muted text-sm leading-relaxed">{cfg.description}</p>
          </div>
          <StatusPill connected={state.connected} syncStatus={state.lastSyncStatus} comingSoon={cfg.comingSoon} />
        </div>

        {/* Connected state */}
        {cfg.comingSoon ? (
          <div className="space-y-3">
            <ul className="space-y-1.5">
              {cfg.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-sm text-muted">
                  <span className={cn('mt-0.5 text-base leading-none', cfg.accentColor)}>•</span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg gap-1.5 bg-transparent text-muted"
              disabled
            >
              <Plug className="w-3.5 h-3.5" />
              Coming soon
            </Button>
          </div>
        ) : state.connected ? (
          <div className="space-y-3">
            {/* Meta info */}
            <div className="rounded-lg bg-canvas border border-border px-3 py-2.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Connected since</span>
                <span className="text-muted">{formatDate(state.connectedAt)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Last sync</span>
                <span className="text-muted">{formatDateTime(state.lastSyncAt)}</span>
              </div>
              {state.lastSyncStatus && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Sync status</span>
                  {state.lastSyncStatus === 'success' ? (
                    <span className="text-guava-green flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Success
                    </span>
                  ) : (
                    <span className="text-danger flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Failed
                    </span>
                  )}
                </div>
              )}
              {state.lastSyncStatus === 'failed' && state.lastSyncError && (
                <p className="text-danger text-xs pt-0.5 border-t border-border">
                  {state.lastSyncError}
                </p>
              )}
            </div>

            {/* Inline sync feedback */}
            {syncResult?.success && syncResult.summary && (
              <div className="flex items-center gap-2 rounded-lg bg-guava-green/10 border border-guava-green/20 px-3 py-2 text-xs text-guava-green">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Sent{' '}
                  {formatZAR(syncResult.summary.totalRevenue)}
                  {syncResult.summary.transactionCount != null
                    ? ` (${syncResult.summary.transactionCount} txns)`
                    : ''}{' '}
                  to {cfg.name}
                </span>
              </div>
            )}
            {syncResult && !syncResult.success && (
              <div className="flex items-center gap-2 rounded-lg bg-danger/10 border border-danger/20 px-3 py-2 text-xs text-danger">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{syncResult.message || 'Sync did not complete.'}</span>
              </div>
            )}
            {syncError && (
              <div className="flex items-center gap-2 rounded-lg bg-danger/10 border border-danger/20 px-3 py-2 text-xs text-danger">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{syncError}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                size="sm"
                className="bg-action hover:opacity-90 text-on-action rounded-lg gap-1.5"
                onClick={handleSync}
                disabled={syncing || disconnecting}
              >
                <RefreshCw className={cn('w-3.5 h-3.5', syncing && 'animate-spin')} />
                {syncing ? 'Syncing…' : 'Sync now'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-muted hover:text-danger hover:border-danger/40"
                onClick={() => setShowConfirm(true)}
                disabled={syncing || disconnecting}
              >
                {disconnecting ? 'Disconnecting…' : 'Disconnect'}
              </Button>
            </div>
          </div>
        ) : (
          /* Not-connected state */
          <div className="space-y-3">
            {/* What this enables */}
            <ul className="space-y-1.5">
              {cfg.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-sm text-muted">
                  <span className={cn('mt-0.5 text-base leading-none', cfg.accentColor)}>•</span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            {/* Connect button */}
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'rounded-lg gap-1.5 bg-transparent transition-colors',
                cfg.accentBg,
                cfg.accentColor,
                cfg.accentBorder,
                cfg.accentHoverBg,
                'hover:text-current hover:border-current'
              )}
            >
              <Plug className="w-3.5 h-3.5" />
              Connect {cfg.name}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
