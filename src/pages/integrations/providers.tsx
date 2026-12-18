

// ── Types ─────────────────────────────────────────────────────────────────────

export type SyncStatus = 'success' | 'failed' | null

export interface ProviderState {
  connected: boolean
  connectedAt: string | null
  lastSyncAt: string | null
  lastSyncStatus: SyncStatus
  lastSyncError: string | null
}

export interface IntegrationsData {
  xero: ProviderState
  quickbooks: ProviderState
  sage: ProviderState
}

export type Provider = 'xero' | 'quickbooks' | 'sage'

export interface SyncResult {
  success: boolean
  providerRef?: string
  summary?: { totalRevenue?: number; transactionCount?: number }
  message?: string
}

// ── Provider config ────────────────────────────────────────────────────────────

export const PROVIDER_CONFIG: Record<
  Provider,
  {
    name: string
    description: string
    accentColor: string
    accentBg: string
    accentHoverBg: string
    accentBorder: string
    comingSoon: boolean
    bullets: string[]
  }
> = {
  xero: {
    name: 'Xero',
    description: 'Push daily sales summaries directly into your Xero accounting books.',
    accentColor: 'text-info',
    accentBg: 'bg-info/10',
    accentHoverBg: 'hover:bg-info/15',
    accentBorder: 'border-info/25',
    comingSoon: true,
    bullets: [
      'Automatic bank transaction entries per sales period',
      'Reconcile coffee-shop revenue without manual exports',
      'Supports multi-organisation Xero accounts',
    ],
  },
  quickbooks: {
    name: 'QuickBooks',
    description: 'Sync sales totals and tax breakdowns with your QuickBooks Online company.',
    accentColor: 'text-guava-green',
    accentBg: 'bg-guava-green-strong/10',
    accentHoverBg: 'hover:bg-guava-green-strong/15',
    accentBorder: 'border-guava-green/25',
    comingSoon: true,
    bullets: [
      'Map sales to QuickBooks income accounts automatically',
      'Daily or weekly summary entries with tax lines',
      'Supports multiple QuickBooks realms',
    ],
  },
  sage: {
    name: 'Sage Accounting',
    description: 'Post sales summaries to Sage Accounting for seamless bookkeeping.',
    accentColor: 'text-guava-green',
    accentBg: 'bg-guava-green-strong/10',
    accentHoverBg: 'hover:bg-guava-green-strong/15',
    accentBorder: 'border-guava-green/25',
    comingSoon: true,
    bullets: [
      'Create journal entries from your daily revenue totals',
      'Keep your Sage ledger up to date without manual entry',
      'Supports Sage Business Cloud Accounting',
    ],
  },
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
    if (msg) return msg
  }
  return fallback
}
