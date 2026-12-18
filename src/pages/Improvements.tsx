import { Lightbulb, CheckCircle, AlertCircle, MessageSquarePlus } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { removeImprovementDraft } from '@/lib/improvementDraft'
import { useImprovements } from '@/pages/improvements/useImprovements'
import { STATUS_LABELS, FILTERS } from '@/pages/improvements/ticketLabels'
import { LogForm } from '@/pages/improvements/LogForm'
import { TicketCard } from '@/pages/improvements/TicketCard'

export default function Improvements() {
  const model = useImprovements()
  const {
    isOwner, user, draftScope, tickets, counts, total, page, loading, loadingMore, loadError,
    filter, setFilter, showForm, setShowForm, headerLogRef, restoreFormFocusRef, toast, load,
    handleLog, handleStatusChange, handleDelete, showSkeleton, showLoadError, hasMore,
  } = model

  return (
    <AppLayout title="Improvements">
      <div className="mx-auto w-full max-w-4xl">
        {/* Screen-reader announced live region (always mounted) */}
        <div aria-live="polite" aria-atomic="true">
          {toast && (
            <div
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={cn(
                'mb-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm',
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
              {toast.message}
            </div>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-xl text-sm text-muted">
            Report a problem or suggest a change. Follow its progress here.
          </p>
          {!showForm && (
            <Button ref={headerLogRef} size="sm" variant="success" onClick={() => setShowForm(true)}>
              <MessageSquarePlus className="h-4 w-4" />
              Log an improvement
            </Button>
          )}
        </div>

        {showForm && <LogForm key={`${user?.id}:${user?.orgId}:${user?.activeCafeId}`} draftScope={draftScope} onSubmit={handleLog} onCancel={() => {
          removeImprovementDraft(draftScope)
          restoreFormFocusRef.current = true
          setShowForm(false)
        }} />}

        {(loadError || counts.all > 0 || tickets.length > 0 || filter !== 'all') && (
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const active = filter === f.value
            const count = loadError ? '-' : counts[f.value] ?? 0
            return (
              <button
                key={f.value}
                aria-pressed={active}
                onClick={() => setFilter(f.value)}
                className={cn(
                  'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
                  active
                    ? 'border-guava-red/30 bg-guava-red/10 font-semibold text-guava-red-text'
                    : 'border-border font-medium text-muted hover:border-rule hover:text-text'
                )}
              >
                {f.label}
                <span className={cn('tabular-nums', active ? 'text-guava-red-text' : 'text-muted')}>{count}</span>
              </button>
            )
          })}
        </div>

        )}
        {/* List */}
        <div aria-busy={loading}>
          {showSkeleton ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="pt-4 pb-4">
                    <Skeleton className="mb-2 h-3 w-24" />
                    <Skeleton className="mb-2 h-4 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : showLoadError ? (
            <div className="flex flex-col items-center justify-center min-h-75 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center">
                <AlertCircle className="h-7 w-7 text-danger" />
              </div>
              <h2 className="mb-2 text-lg font-semibold text-text">Couldn't load improvements</h2>
              <p className="mb-6 max-w-xs text-sm text-muted">Something went wrong fetching the board.</p>
              <Button variant="secondary" onClick={() => load(filter, 1)}>
                Try again
              </Button>
            </div>
          ) : tickets.length > 0 ? (
            <>
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <TicketCard
                    key={ticket._id}
                    ticket={ticket}
                    canManage={isOwner}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
              {hasMore && (
                <div className="mt-4 flex flex-col items-center gap-2">
                  <span className="text-xs text-muted">
                    Showing {tickets.length} of {total}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => load(filter, page + 1, { append: true })}
                    disabled={loadingMore}
                  >
                    {loadingMore ? 'Loading...' : 'Load more'}
                  </Button>
                </div>
              )}
            </>
          ) : showForm ? null : (
            <div className="flex flex-col items-center justify-center min-h-75 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center">
                <Lightbulb className="h-7 w-7 text-muted" />
              </div>
              <h2 className="mb-2 text-lg font-semibold text-text">
                {filter === 'all' ? 'No improvements logged yet' : `Nothing ${STATUS_LABELS[filter].toLowerCase()}`}
              </h2>
              <p className="mb-6 max-w-xs text-sm text-muted">
                {filter === 'all'
                  ? 'Be the first to log something we can fix or improve.'
                  : 'Try a different filter, or log a new improvement.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
