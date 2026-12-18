import { weatherTempLabel } from '@/lib/forecastSignals'
import { factorUnavailableLabel } from '@/components/forecasts/factorState'
import { Cloud, Zap, Calendar, Banknote, Megaphone } from '@/components/ui/glyphs'
import { Badge } from '@/components/ui/badge'
import { OCCASIONAL_SELLER_MAX_QTY } from '@/lib/forecastItems'
import { loadSheddingUnavailableReason, weatherUnavailableReason } from '@/lib/forecastSignals'
import { type useDaySummary } from '@/components/forecasts/day/useDaySummary'
import { deltaColor } from '@/components/forecasts/day/dayLabels'

export function DayItems({ model }: { model: ReturnType<typeof useDaySummary> }) {
  const {
    mode, signals, items, weatherAvailable, loadSheddingAvailable, hasActuals, top5Plan,
    maxQtyPlan, top5Review,
  } = model
  return (
    <>
      {/* Items */}
      {mode === 'plan' && top5Plan.length > 0 && (
        <table className="w-full table-fixed text-right text-sm tabular-nums [overflow-wrap:anywhere]" aria-label="Daily prep">
          <thead className="text-xs text-muted">
            <tr>
              <th scope="col" className="pb-1 text-left font-medium">Item</th>
              <th scope="col" className="w-[31%] pb-1 text-right font-medium">Predicted</th>
              <th scope="col" className="w-[26%] pb-1 text-right font-medium"><span className="sr-only">Suggested stock</span><span aria-hidden="true">Prep</span></th>
            </tr>
          </thead>
          <tbody>
            {top5Plan.map((item) => (
              <tr key={item.itemName} className="border-t border-border">
                <th scope="row" className="py-2 text-left text-[13px] font-medium">{item.itemName}</th>
                <td className="text-muted">
                  <div className="flex items-center justify-end gap-2">
                    <div aria-hidden="true" className="min-w-0 max-w-14 flex-1 rounded-full bg-sheet">
                      <div
                        className="h-1 rounded-full bg-guava-red"
                        style={{ width: `${(item.predictedQty / maxQtyPlan) * 100}%` }}
                      />
                    </div>
                    <span className="min-w-[2ch]">{item.predictedQty}</span>
                  </div>
                </td>
                <td className="font-semibold">{item.suggestedStock ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* A small or brand-new cafe is exactly the account whose whole menu
          sells under two a day. Without this the card rendered a revenue
          figure, some chips, and a blank space where the plan should be —
          which reads as broken rather than as a deliberate omission. */}
      {mode === 'plan' && top5Plan.length === 0 && items.length > 0 && (
        <p className="text-muted text-xs leading-snug">
          Every line here sells under {OCCASIONAL_SELLER_MAX_QTY} a day — keep a few of each on hand
          rather than ordering to a number.
        </p>
      )}

      {mode === 'plan' && items.length === 0 && (
        <p className="text-muted text-xs leading-snug">
          No item predictions for this day yet.
        </p>
      )}

      {mode === 'review' && top5Review.length > 0 && (
        <div className="space-y-1.5">
          {top5Review.map((item) => {
            const pred = item.predictedQty
            const actual = item.actualQty
            const maxBar = actual != null ? Math.max(pred, actual) : pred
            const barFill = actual != null
              ? actual >= pred
                ? 'bg-guava-green/60'
                : 'bg-guava-red/60'
              : 'bg-guava-red/60'
            const barWidth = actual != null
              ? Math.max(8, (actual / maxBar) * 100)
              : Math.max(8, (pred / (top5Review[0].predictedQty || 1)) * 100)

            let deltaLabel: React.ReactNode = null
            if (actual != null) {
              const pct = pred > 0 ? ((actual - pred) / pred) * 100 : 0
              const sign = pct >= 0 ? '+' : ''
              const color = deltaColor(pct)
              deltaLabel = (
                <span className={`text-xs ${color}`}>
                  {sign}{pct.toFixed(0)}%
                </span>
              )
            }

            return (
              <div key={item.itemName} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 basis-28 text-muted text-xs">
                  {item.itemName}
                </span>
                <div className="min-w-0 flex-1 basis-36 flex items-center gap-1.5">
                  {hasActuals && (
                    <div
                      className={`h-1.5 rounded-full ${barFill}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  )}
                  {!hasActuals && (
                    <div
                      className="h-1.5 rounded-full bg-guava-red/60"
                      style={{ width: `${Math.max(8, (pred / (top5Review[0].predictedQty || 1)) * 100)}%` }}
                    />
                  )}
                  <div className="shrink-0 flex flex-col whitespace-nowrap leading-snug gap-0.5">
                    {hasActuals ? (
                      <>
                        <span className="text-muted text-xs">
                          pred: {pred}
                        </span>
                        {actual != null && (
                          <span className="text-muted text-xs">
                            actual: {actual} {deltaLabel}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-muted text-xs">{pred}</span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Signal chips — only in plan mode (review is in the past, signals are historical context) */}
      {mode === 'plan' && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          <Badge
            variant="outline"
            className="text-xs py-0 h-5 px-1.5 gap-1 border-border"
            title={weatherAvailable ? undefined : weatherUnavailableReason(signals.weather)}
          >
            <Cloud className="w-2.5 h-2.5" />
            {weatherAvailable ? (
              `${weatherTempLabel(signals.weather)} · ${signals.weather.condition}`
            ) : (
              <>
                Weather: {factorUnavailableLabel(weatherUnavailableReason(signals.weather)) ?? 'Not available'}
                {/* The reason was in a `title` on a non-focusable badge —
                    mouse-hover only, so unreachable on a phone or by a
                    screen reader. */}
                <span className="sr-only">: {weatherUnavailableReason(signals.weather)}</span>
              </>
            )}
          </Badge>

          {signals.isPayday && (
            <Badge variant="success" className="text-xs py-0 h-5 px-1.5">
              <Banknote className="w-2.5 h-2.5 mr-1" />
              Payday
            </Badge>
          )}

          {signals.isPublicHoliday && (
            <Badge variant="warning" className="text-xs py-0 h-5 px-1.5">
              <Calendar className="w-2.5 h-2.5 mr-1" />
              Public holiday
            </Badge>
          )}

          {signals.isSchoolHoliday && !signals.isPublicHoliday && (
            <Badge variant="warning" className="text-xs py-0 h-5 px-1.5">
              <Calendar className="w-2.5 h-2.5 mr-1" />
              School holiday
            </Badge>
          )}

          {loadSheddingAvailable && signals.loadSheddingStage != null && signals.loadSheddingStage > 0 && (
            <Badge variant="destructive" className="text-xs py-0 h-5 px-1.5">
              <Zap className="w-2.5 h-2.5 mr-1" />
              Stage {signals.loadSheddingStage}
            </Badge>
          )}

          {!loadSheddingAvailable && (
            <Badge
              variant="outline"
              className="text-xs py-0 h-5 px-1.5"
              title={loadSheddingUnavailableReason(signals)}
            >
              <Zap className="w-2.5 h-2.5 mr-1" />
              Load shedding: {factorUnavailableLabel(loadSheddingUnavailableReason(signals)) ?? 'Not available'}
              <span className="sr-only">: {loadSheddingUnavailableReason(signals)}</span>
            </Badge>
          )}

          {(signals.events ?? []).map((ev) => (
            <Badge
              key={ev.name}
              className="text-xs py-0 h-5 px-1.5 bg-info/30 text-info border-transparent"
            >
              <Megaphone className="w-2.5 h-2.5 mr-1" />
              {ev.name} · {ev.impact}
            </Badge>
          ))}
        </div>
      )}
    </>
  )
}
