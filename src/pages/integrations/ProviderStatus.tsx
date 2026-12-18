import { CheckCircle, Unplug } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { type SyncStatus } from '@/pages/integrations/providers'

// ── StatusPill ────────────────────────────────────────────────────────────────

export function StatusPill({
  connected,
  syncStatus,
  comingSoon = false,
}: {
  connected: boolean
  syncStatus: SyncStatus
  comingSoon?: boolean
}) {
  if (comingSoon) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-guava-yellow/25 bg-guava-yellow/10 px-2.5 py-0.5 text-xs font-medium text-guava-yellow">
        <span className="w-1.5 h-1.5 rounded-full bg-guava-yellow" />
        Coming soon
      </span>
    )
  }

  if (!connected) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-border px-2.5 py-0.5 text-xs font-medium text-muted">
        <span className="w-1.5 h-1.5 rounded-full bg-surface-2" />
        Not connected
      </span>
    )
  }
  if (syncStatus === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-0.5 text-xs font-medium text-danger">
        <span className="w-1.5 h-1.5 rounded-full bg-guava-red" />
        Sync failed
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-guava-green/30 bg-guava-green/10 px-2.5 py-0.5 text-xs font-medium text-guava-green">
      <CheckCircle className="w-3 h-3" />
      Connected
    </span>
  )
}

// ── ConfirmDialog ─────────────────────────────────────────────────────────────

export function ConfirmDialog({
  provider,
  onConfirm,
  onCancel,
}: {
  provider: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4">
      <div className="w-full max-w-sm rounded-xl bg-surface border border-border p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-8 h-8 flex items-center justify-center shrink-0">
            <Unplug className="w-4 h-4 text-danger" />
          </div>
          <div>
            <p className="text-text font-semibold text-sm">Disconnect {provider}?</p>
            <p className="text-muted text-sm mt-1">
              You'll need to reconnect to sync sales data.
            </p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            size="sm"
            className="bg-guava-red hover:bg-guava-red text-white rounded-lg"
            onClick={onConfirm}
          >
            Disconnect
          </Button>
        </div>
      </div>
    </div>
  )
}
