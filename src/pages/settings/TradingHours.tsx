import { Clock, Pencil, Save } from '@/components/ui/glyphs'
import { tradingHoursSalesHint, UNSAVED_TRADING_HOURS_HINT } from '@/lib/tradingHoursHints'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type useSettingsEditor } from '@/pages/settings/useSettingsEditor'
import { DAY_LABELS, OVERNIGHT_UNSUPPORTED_HINT, formatTimeRange, StatusBanner } from '@/pages/settings/cafeSettings'

export function TradingHours({ model }: { model: ReturnType<typeof useSettingsEditor> }) {
  const {
    isOwner, loaded, tradingHours, hoursState, hoursError, copiedHours, isEditingHours,
    setIsEditingHours, updateDay, handleHoursSave, handleHoursCancel, invalidDays, monday,
    copyWeekdays, hintByDay,
  } = model
  return (
    <>
      <Card className="xl:col-span-2">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-guava-red-text" />
                <CardTitle>Trading Hours</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Guava measures sales and forecast accuracy during open hours.
              </CardDescription>
            </div>
            {isOwner && !isEditingHours && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingHours(true)}
                disabled={!loaded}
                aria-label="Edit trading hours"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditingHours ? (
            <form tabIndex={-1} aria-label="Trading hours" id="hours-editor" onSubmit={handleHoursSave} className="space-y-4">
              {monday && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" size="sm" disabled={hoursState === 'saving' || invalidDays.has(1)} onClick={copyWeekdays}>
                    Copy Monday to Tue–Fri
                  </Button>
                  <span role="status" className="text-xs text-muted">{copiedHours ? 'Copied. Review before saving.' : ''}</span>
                </div>
              )}
              <div className="rounded-lg border border-border bg-sheet divide-y divide-border">
                <div className="hidden sm:grid sm:grid-cols-[140px_120px_1fr_1fr] gap-3 px-4 py-2.5 text-xs uppercase tracking-wider text-muted font-medium">
                  <span>Day</span>
                  <span>Status</span>
                  <span>Opens</span>
                  <span>Closes</span>
                </div>
                {tradingHours.map((entry) => {
                  const dayLabel = DAY_LABELS[entry.dayOfWeek]
                  const dayInvalid = invalidDays.has(entry.dayOfWeek)
                  const hintId = `hours-error-${entry.dayOfWeek}`
                  return (
                    <div
                      key={entry.dayOfWeek}
                      className="grid grid-cols-2 sm:grid-cols-[140px_120px_1fr_1fr] gap-3 px-4 py-3 items-center"
                    >
                      <span className="text-sm font-medium text-text">{dayLabel}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={entry.isOpen}
                        aria-label={`${dayLabel} ${entry.isOpen ? 'open' : 'closed'}`}
                        onClick={() => updateDay(entry.dayOfWeek, { isOpen: !entry.isOpen })}
                        className={
                          entry.isOpen
                            ? 'min-h-10 px-3 rounded-full text-xs font-medium bg-guava-green/15 text-guava-green border border-guava-green/30 hover:bg-guava-green/25 transition-colors w-fit'
                            : 'min-h-10 px-3 rounded-full text-xs font-medium bg-surface-2 text-muted border border-border hover:bg-surface-2 transition-colors w-fit'
                        }
                      >
                        {entry.isOpen ? 'Open' : 'Closed'}
                      </button>
                      <Input
                        type="time"
                        aria-label={`${dayLabel} opening time`}
                        value={entry.openTime}
                        onChange={(e) => updateDay(entry.dayOfWeek, { openTime: e.target.value })}
                        disabled={!entry.isOpen}
                        className={!entry.isOpen ? 'opacity-50' : ''}
                      />
                      <Input
                        type="time"
                        aria-label={`${dayLabel} closing time`}
                        value={entry.closeTime}
                        onChange={(e) => updateDay(entry.dayOfWeek, { closeTime: e.target.value })}
                        disabled={!entry.isOpen}
                        aria-invalid={dayInvalid || undefined}
                        aria-describedby={dayInvalid ? hintId : undefined}
                        className={!entry.isOpen ? 'opacity-50' : ''}
                      />
                      {/* The cafe's own sales disagreeing with this switch,
                          said where the switch is. */}
                      {hintByDay.has(entry.dayOfWeek) && (
                        <p className="col-span-2 sm:col-span-4 text-xs text-guava-yellow">
                          {tradingHoursSalesHint(hintByDay.get(entry.dayOfWeek)!, loaded?.tradingHoursSaved !== false)}
                        </p>
                      )}
                      {/* Explained at the row, as it is typed — not saved up
                          for a banner at the bottom after Save is pressed. */}
                      {dayInvalid && (
                        <p id={hintId} className="col-span-2 sm:col-span-4 text-xs text-danger">
                          {dayLabel}: {OVERNIGHT_UNSUPPORTED_HINT}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
              <StatusBanner state={hoursState} error={hoursError} />
              <div className="hours-actions flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleHoursCancel}
                  disabled={hoursState === 'saving'}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={hoursState === 'saving'}>
                  <Save className="w-3.5 h-3.5" />
                  {hoursState === 'saving' ? 'Saving...' : 'Save Trading Hours'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-sheet divide-y divide-border">
                {/* Without this the card rendered an empty bordered rectangle
                    on a load failure, which reads as "no hours configured". */}
                {tradingHours.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-muted">
                    Trading hours could not be loaded.
                  </p>
                )}
                {loaded?.tradingHoursSaved === false && (
                  <p className="px-4 py-3 text-xs text-muted">{UNSAVED_TRADING_HOURS_HINT}</p>
                )}
                {tradingHours.map((entry) => {
                  const dayLabel = DAY_LABELS[entry.dayOfWeek]
                  return (
                    <div
                      key={entry.dayOfWeek}
                      className="grid grid-cols-[1fr_auto] gap-3 px-4 py-3 items-center"
                    >
                      <span className="text-sm font-medium text-text">{dayLabel}</span>
                      <span
                        className={
                          entry.isOpen
                            ? 'text-sm font-medium text-text tabular-nums'
                            : 'text-xs font-medium text-muted uppercase tracking-wide'
                        }
                      >
                        {formatTimeRange(entry)}
                      </span>
                      {hintByDay.has(entry.dayOfWeek) && (
                        <p className="col-span-full text-xs text-guava-yellow">
                          {tradingHoursSalesHint(hintByDay.get(entry.dayOfWeek)!, loaded?.tradingHoursSaved !== false)}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
              <StatusBanner state={hoursState} error={hoursError} />
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
