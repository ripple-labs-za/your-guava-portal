import { type ComponentType } from 'react'
import { Link } from 'react-router'
import { AlertCircle, CheckCircle } from '@/components/ui/glyphs'
import { cn } from '@/lib/utils'
import type { CafeBasic } from '@/types'

export type ToastState = { type: 'success' | 'error'; message: string; seatLimit?: boolean; billingRequired?: boolean } | null
export type SeatSummary = { plan: string; used: number; active?: number; pending?: number; included: number; remaining: number }
export type LocationUsage = { used: number; included: number; plan?: string }
export type AccountUsageResponse = {
  organization?: { plan?: string }
  usage?: { locations?: { used: number; included: number } }
}
export type PendingInvitation = {
  _id: string
  name: string
  email: string
  cafeIds: CafeBasic[]
  expiresAt: string
  createdAt: string
  status: 'pending' | 'expired'
  permissions?: { canSpendCredits: boolean }
}

export const formatExpiry = (value: string) => {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}

export function Toast({ toast, onReviewMembers }: { toast: ToastState; onReviewMembers?: () => void }) {
  if (!toast) return null
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm',
        toast.type === 'success'
          ? 'border-guava-green/20 bg-guava-green/10 text-guava-green'
          : 'border-danger/30 bg-danger/10 text-danger'
      )}
    >
      {toast.type === 'success' ? (
        <CheckCircle className="h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0" />
      )}
      <div className="min-w-0">
        <p>{toast.message}</p>
        {(toast.seatLimit || toast.billingRequired) && (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            <Link className="underline underline-offset-2" to="/settings?section=billing">Review billing</Link>
            {toast.seatLimit && <a className="underline underline-offset-2" href="#team-members" onClick={onReviewMembers}>Review members</a>}
          </div>
        )}
      </div>
    </div>
  )
}

export function StatTile({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string
  value: string
  sub?: string
  icon: ComponentType<{ className?: string }>
  tone?: 'neutral' | 'good' | 'warn'
}) {
  const toneClass = {
    neutral: 'text-muted',
    good: 'text-muted',
    warn: 'text-guava-yellow',
  }[tone]

  return (
    <div className="rounded-2xl bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-text">{value}</p>
          {sub && <p className="mt-1 truncate text-xs text-muted">{sub}</p>}
        </div>
        <div className={cn('hidden sm:flex h-7 w-7 shrink-0 items-center justify-center', toneClass)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  )
}
