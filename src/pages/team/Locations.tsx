import { Archive, ArchiveRestore, Building2, MapPin, Plus, Store } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { type useTeamActions } from '@/pages/team/useTeamActions'

export function Locations({ model }: { model: ReturnType<typeof useTeamActions> }) {
  const {
    cafes, archivedCafes, setCafePendingArchive, restoringCafeId, seats, loadError,
    seatLimitReached, handleRestoreCafe, locationPlan, locationLimitReached, openLocationDialog,
  } = model
  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Store className="h-4 w-4 text-guava-red-text" />
                Locations
              </CardTitle>
              <CardDescription>{loadError ? 'Location count unavailable' : `${cafes.length} cafe${cafes.length === 1 ? '' : 's'}`}</CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={openLocationDialog}
              disabled={locationLimitReached}
              aria-label="Add location"
              // The same reason the header button gives (UAT-09-S01): a disabled icon said nothing about why.
              title={locationLimitReached ? `Location limit reached on the ${locationPlan ?? 'current'} plan` : undefined}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadError && cafes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-sheet px-4 py-8 text-center">
              <p className="text-sm text-muted">Locations could not be loaded.</p>
            </div>
          ) : cafes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-sheet px-4 py-8 text-center">
              <Building2 className="mx-auto mb-3 h-5 w-5 text-muted" />
              <p className="text-sm text-muted">No locations yet</p>
            </div>
          ) : (
            cafes.map((cafe) => (
              <div key={cafe._id} className="flex items-center gap-3 rounded-lg border border-border bg-sheet px-3 py-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center text-muted">
                  <MapPin className="h-4 w-4" />
                </div>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">{cafe.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Archive ${cafe.name}`}
                  title={cafes.length <= 1 ? 'An organisation needs at least one active location' : 'Archive location'}
                  disabled={cafes.length <= 1}
                  onClick={() => setCafePendingArchive(cafe)}
                >
                  <Archive className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
          {archivedCafes.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Archived</p>
              {archivedCafes.map((cafe) => (
                <div key={cafe._id} className="flex items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-muted">{cafe.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Restore ${cafe.name}`}
                    disabled={restoringCafeId === cafe._id || locationLimitReached}
                    onClick={() => void handleRestoreCafe(cafe)}
                  >
                    <ArchiveRestore className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          {seats && (
            <>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Seat usage</span>
                  <span className="font-medium text-text">{seats.used}/{seats.included}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full border border-border bg-sheet">
                  <div
                    className={cn('h-full rounded-full', seatLimitReached ? 'bg-guava-red' : 'bg-guava-green')}
                    style={{ width: `${Math.min(100, Math.round((seats.used / seats.included) * 100))}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
