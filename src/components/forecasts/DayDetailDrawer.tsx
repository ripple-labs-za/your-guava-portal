import { DialogArt } from '@/components/ui/DialogArt'
import { X, Coffee, Droplets, UtensilsCrossed, Waves, Sparkles } from '@/components/ui/glyphs'
import { Separator } from '@/components/ui/separator'
import { ModifierBreakdown } from '@/components/forecasts/ModifierBreakdown'
import { formatZAR } from '@/lib/money'
import { useDayDetails } from '@/components/forecasts/detail/useDayDetails'
import { type Props, getDayLabel, fullDate, SHOW_INVENTORY_ROLLUP } from '@/components/forecasts/detail/dayReview'
import { ItemBreakdown } from '@/components/forecasts/detail/ItemBreakdown'

export function DayDetailDrawer(props: Props) {
  const model = useDayDetails(props)
  const {
    forecast, weekAvg, onClose, dialogRef, totalPredictedRevenue, calendarDate, isClosed,
    isPast, delta, isNeutral, deltaColor, deltaPrefix, hasActuals, actualRevenue, revDelta,
    worstMiss, inventory, basis,
  } = model

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-dim z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        ref={dialogRef}
        className="fixed right-0 top-0 h-full bg-surface border-l border-border z-50 overflow-y-auto
                   w-full sm:w-130"
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-forecast-dialog-title"
        tabIndex={-1}
      >
        {/* Header */}
        <div className="sticky top-0 bg-surface border-b border-border px-5 py-4 flex items-center gap-3 z-10">
          <DialogArt name="calendar" />
          <div className="min-w-0 flex-1">
            <p id="day-forecast-dialog-title" className="text-text font-semibold text-base">
              {isClosed ? 'Closed day' : isPast ? 'Day review' : 'Day forecast'} — {getDayLabel(calendarDate)}
            </p>
            <p className="text-muted text-xs mt-0.5">{fullDate(calendarDate)}</p>
          </div>
          <button
            onClick={onClose}
            className="text-muted hover:text-text p-3.5 -mr-2 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green"
            aria-label="Close forecast details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-5">
          {forecast.availability?.scheduleSource === 'inferred_from_sales' && (
            <p className="text-xs text-muted">Assumed open: hours not saved</p>
          )}
          {/* Revenue tile */}
          <div className="rounded-lg bg-sheet border border-border p-4">
            {isClosed ? (
              <>
                <p className="text-guava-red-text text-xs font-semibold uppercase tracking-wide">Closed</p>
                <p className="mt-2 text-text text-lg font-semibold">No trading forecast</p>
                <p className="mt-1 text-sm text-muted">
                  {forecast.availability?.reason || 'This café is closed for the day.'}
                </p>
              </>
            ) : isPast && hasActuals && actualRevenue != null ? (
              <>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-muted text-xs mb-1">Predicted revenue</p>
                    <p className="text-muted text-2xl font-bold">
                      {formatZAR(totalPredictedRevenue)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-muted text-xs mb-1">Actual revenue</p>
                    <p className="text-text text-2xl font-bold">
                      {formatZAR(actualRevenue)}
                    </p>
                  </div>
                </div>
                {revDelta !== null && (
                  <p
                    className={`text-sm mt-2 ${
                      Math.abs(revDelta) <= 5
                        ? 'text-guava-green'
                        : Math.abs(revDelta) <= 15
                        ? 'text-guava-yellow'
                        : 'text-guava-red-text'
                    }`}
                  >
                    {revDelta >= 0 ? '+' : ''}{revDelta.toFixed(0)}% vs predicted
                  </p>
                )}
              </>
            ) : isPast && !hasActuals ? (
              <>
                <p className="text-muted text-xs mb-1">Predicted revenue</p>
                <p className="text-text text-3xl font-bold">
                  {formatZAR(totalPredictedRevenue)}
                </p>
                <p className="text-muted text-sm mt-2">
                  Awaiting matched sales data for this day.
                </p>
              </>
            ) : isPast && hasActuals ? (
              <>
                <p className="text-muted text-xs mb-1">Predicted revenue</p>
                <p className="text-text text-3xl font-bold">
                  {formatZAR(totalPredictedRevenue)}
                </p>
                <p className="text-muted text-sm mt-2">
                  Actual item counts are available, but actual revenue was not stored for this day.
                </p>
              </>
            ) : (
              <>
                <p className="text-muted text-xs mb-1">Predicted revenue</p>
                <p className="text-text text-3xl font-bold">
                  {formatZAR(totalPredictedRevenue)}
                </p>
                {weekAvg > 0 && (
                  <p className={`text-sm mt-1 ${deltaColor}`}>
                    {isNeutral ? 'On par with' : `${deltaPrefix}${delta.toFixed(0)}% vs`} this week's average
                  </p>
                )}
              </>
            )}
          </div>

          {/* ── PAST: What we missed ────────────────────────────────────────── */}
          {!isClosed && isPast && worstMiss.length > 0 && (
            <div>
              <p className="text-text text-xs font-semibold uppercase tracking-wider mb-3">
                What we missed
              </p>
              <div className="space-y-2">
                {worstMiss.map((item) => {
                  const actual = item.actual ?? 0
                  const diff = actual - item.predictedQty
                  const absDiff = Math.abs(diff)
                  return (
                    <div key={item.itemName} className="text-xs text-muted">
                      <span className="text-text">{item.itemName}</span>
                      {' — '}predicted {item.predictedQty}, actual {actual},{' '}
                      <span className={diff > 0 ? 'text-guava-green' : 'text-guava-red-text'}>
                        {item.missedUnits > 0
                          ? `${item.missedUnits} units the forecast did not see at all`
                          : `${diff > 0 ? 'over by' : 'under by'} ${absDiff} units`}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {!isClosed && <Separator className="bg-border" />}
          <ItemBreakdown model={model} />

          {!isClosed && !isPast && (
            <details className="border-t border-border">
              <summary className="cursor-pointer py-4 text-sm font-semibold">Why this prediction?</summary>
              <ModifierBreakdown forecast={forecast} basis={basis} />
            </details>
          )}

          {/* ── FUTURE only: Inventory rollup + AI insight ─────────────────── */}
          {!isClosed && !isPast && SHOW_INVENTORY_ROLLUP && (
            <>
              <Separator className="bg-border" />

              <div>
                <p className="text-text text-xs font-semibold uppercase tracking-wider mb-3">
                  Rough inventory hint
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-sheet border border-border p-3 flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-guava-red-text shrink-0" />
                    <div>
                      <p className="text-text text-sm font-semibold">≈ {inventory.coffee}</p>
                      <p className="text-muted text-xs">coffee drinks</p>
                    </div>
                  </div>
                  <div className="rounded-lg bg-sheet border border-border p-3 flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-guava-green shrink-0" />
                    <div>
                      <p className="text-text text-sm font-semibold">≈ {inventory.cold}</p>
                      <p className="text-muted text-xs">cold drinks</p>
                    </div>
                  </div>
                  <div className="rounded-lg bg-sheet border border-border p-3 flex items-center gap-2">
                    <UtensilsCrossed className="w-4 h-4 text-guava-yellow shrink-0" />
                    <div>
                      <p className="text-text text-sm font-semibold">≈ {inventory.food}</p>
                      <p className="text-muted text-xs">food items</p>
                    </div>
                  </div>
                  <div className="rounded-lg bg-sheet border border-border p-3 flex items-center gap-2">
                    <Waves className="w-4 h-4 text-muted shrink-0" />
                    <div>
                      <p className="text-text text-sm font-semibold">≈ {inventory.water}</p>
                      <p className="text-muted text-xs">waters</p>
                    </div>
                  </div>
                </div>
                <p className="text-muted text-xs mt-3 leading-relaxed">
                  Rollup uses only suggested stock values returned by the forecast service.
                </p>
              </div>

              <Separator className="bg-border" />

              <div className="rounded-lg bg-sheet border border-border p-4 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-guava-red-text shrink-0 mt-0.5" />
                <p className="text-muted text-xs leading-relaxed">
                  AI insights load globally - see{' '}
                  <span className="text-guava-red-text">Ask Guava</span> for the full list powered by Claude.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
