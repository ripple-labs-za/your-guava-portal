import { CalendarPlus, Trash2, Pencil } from '@/components/ui/glyphs'
import { EventEditForm } from '@/components/forecasts/EventEditForm'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { eventDayKey } from '@/lib/date'
import { type useFactorRules } from '@/pages/factors/useFactorRules'
import { closureWindowLabel, fmtPct, fmtZar, fmtDate } from '@/pages/factors/factorLabels'
import { ToggleRow } from '@/pages/factors/FactorFields'

export function FactorEvents({ model }: { model: ReturnType<typeof useFactorRules> }) {
  const {
    setEvents, eventEffects, eventEffectSummary, eventSaving, deletingEventId,
    confirmingEventId, setConfirmingEventId, editingEventId, setEditingEventId, eventName,
    setEventName, eventDate, setEventDate, eventImpact, setEventImpact, eventImpactPct,
    setEventImpactPct, eventNotes, setEventNotes, eventRecurring, setEventRecurring, showNotice,
    load, sortedEvents, todayKey, defaultEventPct, eventsUnlocked, addEvent, deleteEvent,
  } = model
  return (
    <>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 text-info" />
              <CardTitle>Add Event</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={addEvent} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="factor-event-name">Event name</Label>
                  <Input id="factor-event-name" value={eventName} onChange={(event) => setEventName(event.target.value)} placeholder="Saturday market" disabled={!eventsUnlocked} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="factor-event-date">Date</Label>
                  <Input id="factor-event-date" type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} disabled={!eventsUnlocked} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Impact</Label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: 'low' as const, label: `Low ${fmtPct(defaultEventPct('low'))}` },
                    { value: 'medium' as const, label: `Medium ${fmtPct(defaultEventPct('medium'))}` },
                    { value: 'high' as const, label: `High ${fmtPct(defaultEventPct('high'))}` },
                  ]).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      disabled={!eventsUnlocked}
                      onClick={() => setEventImpact(option.value)}
                      className={cn(
                        'rounded-lg border px-2 py-2 text-xs font-medium transition-colors',
                        !eventsUnlocked && 'cursor-not-allowed opacity-50',
                        eventImpact === option.value
                          ? 'border-guava-green/30 bg-guava-green/10 text-guava-green'
                          : 'border-border bg-sheet text-muted hover:border-rule'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="factor-event-impact">Custom impact</Label>
                  <Input id="factor-event-impact" type="number" min={-90} max={200} step={1} value={eventImpactPct} onChange={(event) => setEventImpactPct(event.target.value)} placeholder={`${defaultEventPct(eventImpact)}`} disabled={!eventsUnlocked} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="factor-event-notes">Notes</Label>
                  <Input id="factor-event-notes" value={eventNotes} onChange={(event) => setEventNotes(event.target.value)} placeholder="High foot traffic" disabled={!eventsUnlocked} />
                </div>
              </div>
              <ToggleRow label="Repeats every year on this date" checked={eventRecurring} onChange={setEventRecurring} disabled={!eventsUnlocked} />
              <div className="flex justify-end">
                <Button type="submit" disabled={eventSaving || !eventsUnlocked}>
                  <CalendarPlus className="h-3.5 w-3.5" />
                  {eventSaving ? 'Adding...' : 'Add Event'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
          </CardHeader>
          <CardContent>
            {sortedEvents.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No upcoming events.</p>
            ) : (
              <div className="space-y-2">
                {sortedEvents.map((event) => {
                  const isPast = !event.recurring && eventDayKey(event) < todayKey
                  return editingEventId === event._id ? (
                    <EventEditForm
                      key={event._id}
                      event={event}
                      onCancel={() => setEditingEventId(null)}
                      onError={(message) => showNotice('error', message)}
                      onSaved={async (saved) => {
                        setEvents((current) => current.map((entry) => (entry._id === saved._id ? saved : entry)))
                        setEditingEventId(null)
                        showNotice('success', 'Event updated.')
                        await load()
                      }}
                    />
                  ) : (
                    <div
                      key={event._id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg border border-border bg-sheet px-3 py-2.5',
                        isPast && 'opacity-60'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-text">{event.name}</p>
                          {event.type === 'closure' ? (
                            <Badge variant="destructive">Closed all day</Badge>
                          ) : event.type === 'partial_closure' ? (
                            <Badge variant="warning">Partly closed{closureWindowLabel(event)}</Badge>
                          ) : (
                            <Badge variant="secondary">{fmtPct(event.impactPct ?? defaultEventPct(event.impact))}</Badge>
                          )}
                          {event.recurring && <Badge variant="secondary">Repeats yearly</Badge>}
                          {isPast && <Badge variant="outline">Past</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-muted">{fmtDate(eventDayKey(event))}</p>
                      </div>
                      {/* One click used to delete the event outright, with no
                          confirm and no undo (FB-019): ask in place, naming it. */}
                      {confirmingEventId === event._id ? (
                        <div className="flex shrink-0 items-center gap-2" role="group" aria-label={`Remove ${event.name}?`}>
                          <span className="text-xs text-text">Remove {event.name}?</span>
                          <Button
                            variant="outline"
                            size="sm"
                            autoFocus
                            aria-label={`Keep ${event.name}`}
                            onClick={() => setConfirmingEventId(null)}
                          >
                            Keep
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            aria-label={`Confirm removing ${event.name}`}
                            disabled={deletingEventId != null}
                            onClick={() => deleteEvent(event._id)}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit event ${event.name}`}
                          disabled={!eventsUnlocked || deletingEventId != null}
                          onClick={() => {
                            setConfirmingEventId(null)
                            setEditingEventId(event._id)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          // Was an icon-only button with no accessible
                          // name at all: "button", repeated once per
                          // event, for an irreversible delete.
                          aria-label={`Remove event ${event.name}`}
                          disabled={deletingEventId != null}
                          onClick={() => setConfirmingEventId(event._id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Past Event Results</CardTitle>
                <CardDescription>Actual sales compared with normal same-weekday trading.</CardDescription>
              </div>
              {eventEffectSummary && (
                <Badge variant="secondary">{eventEffects.filter((effect) => effect.revenueImpactPct != null).length} measured</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {eventEffects.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                Add events and upload sales for those dates to measure their effect.
              </p>
            ) : (
              <div
                className="overflow-auto rounded-lg border border-border"
                role="region"
                aria-label="Past event results, scrollable"
                tabIndex={0}
              >
                <table className="w-full min-w-[920px] text-sm">
                  <thead className="bg-sheet text-left text-sm text-muted">
                    <tr>
                      <th className="px-3 py-2">Event</th>
                      <th className="px-3 py-2">Actual sales</th>
                      <th className="px-3 py-2">Normal day</th>
                      <th className="px-3 py-2">Sales lift</th>
                      <th className="px-3 py-2">Expected</th>
                      <th className="px-3 py-2">Difference</th>
                      <th className="px-3 py-2">Confidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventEffects.map((effect) => (
                      <tr key={effect.eventId} className="border-t border-border">
                        <td className="px-3 py-3">
                          <p className="font-medium text-text">{effect.name}</p>
                          <p className="mt-1 text-xs text-muted">{fmtDate(effect.dateKey ?? effect.date)}</p>
                        </td>
                        <td className="px-3 py-3 text-text">
                          {fmtZar(effect.actualRevenue)}
                          <p className="mt-1 text-xs text-muted">{effect.actualTransactions} transactions</p>
                        </td>
                        <td className="px-3 py-3 text-muted">
                          {fmtZar(effect.baselineRevenue)}
                          <p className="mt-1 text-xs">{effect.baselineDayCount} comparable days</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn(
                            'font-semibold',
                            effect.revenueImpactPct == null ? 'text-muted' : effect.revenueImpactPct >= 0 ? 'text-guava-green' : 'text-danger'
                          )}>
                            {effect.revenueImpactPct == null ? effect.actualTransactions === 0 ? 'No sales uploaded' : 'No comparable days' : fmtPct(effect.revenueImpactPct)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-muted">{effect.expectedApplied === false && effect.expectedNote
                          ? <span className="text-xs">{effect.expectedNote}</span> : fmtPct(effect.expectedImpactPct)}</td>
                        <td className="px-3 py-3">
                          <span className={cn(
                            'font-medium',
                            (effect.vsExpectedPct ?? 0) >= 0 ? 'text-guava-green' : 'text-guava-yellow'
                          )}>
                            {fmtPct(effect.vsExpectedPct)}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={effect.confidence === 'high' ? 'success' : 'secondary'}>
                            {effect.confidence}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
