import { useState } from 'react'
import { Trash2, User as UserIcon } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import type { Improvement, ImprovementStatus } from '@/types'
import { AREA_LABELS, PRIORITY_BADGE, STATUS_OPTIONS, STATUS_LABELS, STATUS_BADGE, formatDate, TypeChip } from '@/pages/improvements/ticketLabels'

// ── Ticket card ────────────────────────────────────────────────────────────────

export interface TicketCardProps {
  ticket: Improvement
  canManage: boolean
  onStatusChange: (id: string, status: ImprovementStatus) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function TicketCard({ ticket, canManage, onStatusChange, onDelete }: TicketCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const reporter = ticket.createdBy?.name || ticket.createdBy?.email || 'A team member'

  async function handleStatus(status: ImprovementStatus) {
    setBusy(true)
    try {
      await onStatusChange(ticket._id, status)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await onDelete(ticket._id)
    } finally {
      setBusy(false)
      setConfirmingDelete(false)
    }
  }

  return (
    // Container opacity composites the card's own text against the page:
    // `text-muted` measured 3.08:1 at 70% and 2.37:1 at 55%, well under AA, on
    // content the user is still expected to read. The status badge and a dashed
    // border carry the state instead, at full text contrast.
    <Card className={cn(ticket.status === 'declined' && 'border-dashed')}>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted">#{ticket.ticketNumber}</span>
              <TypeChip type={ticket.type} />
              <Badge variant={STATUS_BADGE[ticket.status]} className="text-xs">
                {STATUS_LABELS[ticket.status]}
              </Badge>
            </div>
            <h3 className="text-sm font-semibold text-text">{ticket.title}</h3>
          </div>
          <Badge variant={PRIORITY_BADGE[ticket.priority]} className="shrink-0 text-xs capitalize">
            {ticket.priority}
          </Badge>
        </div>

        <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{ticket.description}</p>

        {ticket.desiredOutcome && (
          <div className="mt-3 rounded-lg border border-border bg-surface px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Desired outcome</p>
            <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{ticket.desiredOutcome}</p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">{AREA_LABELS[ticket.area]}</span>
          <span className="inline-flex items-center gap-1">
            <UserIcon className="h-3 w-3" />
            {reporter}
          </span>
          <span>{formatDate(ticket.createdAt)}</span>
        </div>

        {canManage && (
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              <Label htmlFor={`status-${ticket._id}`} className="text-xs text-muted">
                Status
              </Label>
              <select
                id={`status-${ticket._id}`}
                value={ticket.status}
                disabled={busy}
                onChange={(e) => handleStatus(e.target.value as ImprovementStatus)}
                className="h-7 rounded-md border border-rule bg-sheet px-2 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green disabled:opacity-50"
                aria-label={`Status for ticket ${ticket.ticketNumber}`}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            {confirmingDelete ? (
              <div className="flex items-center gap-1.5" role="group" aria-label={`Confirm deleting ticket ${ticket.ticketNumber}`}>
                <span className="text-xs text-muted">Delete?</span>
                <Button variant="destructive" size="sm" className="h-7" onClick={handleDelete} disabled={busy}>
                  Yes
                </Button>
                <Button variant="ghost" size="sm" className="h-7" onClick={() => setConfirmingDelete(false)} disabled={busy} autoFocus>
                  No
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted hover:text-danger"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Delete ticket ${ticket.ticketNumber}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
