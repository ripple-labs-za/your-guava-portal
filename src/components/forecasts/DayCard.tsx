import { weatherTempLabel } from '@/lib/forecastSignals'
import { factorUnavailableLabel } from '@/components/forecasts/factorState'
import { Cloud } from '@/components/ui/glyphs'
import { ClosedDayNotice } from '@/components/forecasts/ClosedDayNotice'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatZAR } from '@/lib/money'
import { weatherUnavailableReason } from '@/lib/forecastSignals'
import { useDaySummary } from '@/components/forecasts/day/useDaySummary'
import { type Props, getDayLabel, formatDate, OpenDetailButton } from '@/components/forecasts/day/dayLabels'
import { DayItems } from '@/components/forecasts/day/DayItems'

export function DayCard(props: Props) {
  const model = useDaySummary(props)
  const {
    forecast, weekAvg, mode, onClick, signals, totalPredictedRevenue, calendarDate,
    weatherAvailable, hasActuals, actualRevenue, delta, isNeutral, revDeltaColor, deltaPrefix,
    acc, accColor,
  } = model

  if (forecast.availability?.status === 'closed') {
    return (
      <Card onClick={onClick} className="min-w-0 break-words cursor-pointer hover:border-rule transition-colors">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-text font-semibold text-sm">{getDayLabel(calendarDate)}</p>
              <p className="text-muted text-xs">{formatDate(calendarDate)}</p>
            </div>
            <Badge variant="destructive">Closed</Badge>
          </div>
          {/* A closure the sales record contradicts is a setting to fix, not a
              fact to absorb, so it is an alert with a way out rather than the
              same muted line as a genuine day off. */}
          {forecast.availability.contradictsHistory ? (
            <ClosedDayNotice availability={forecast.availability} />
          ) : (
            <div className="rounded-lg border border-border bg-sheet px-3 py-3">
              <p className="text-sm font-medium text-text">No trading forecast</p>
              <p className="mt-1 text-xs text-muted">
                {forecast.availability.reason || 'This café is closed for the day.'}
              </p>
            </div>
          )}
          <OpenDetailButton label={getDayLabel(calendarDate)} onClick={onClick} />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card onClick={onClick} className="min-w-0 break-words cursor-pointer hover:border-rule transition-colors">
      <CardContent className="p-4 space-y-3">
        {forecast.availability?.scheduleSource === 'inferred_from_sales' && (
          <p className="text-xs text-muted">Assumed open: hours not saved</p>
        )}
        {/* Header row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-text font-semibold text-sm">{getDayLabel(calendarDate)}</p>
            <p className="text-muted text-xs">{formatDate(calendarDate)}</p>
          </div>
          <div className="text-right space-y-1">
            {mode === 'review' && hasActuals && actualRevenue != null ? (
              <>
                <p className="text-text font-bold text-lg leading-tight">
                  {formatZAR(actualRevenue)}
                </p>
                <p className="text-xs text-muted">
                  pred {formatZAR(totalPredictedRevenue)}
                </p>
              </>
            ) : mode === 'review' && !hasActuals ? (
              <>
                <p className="text-muted font-semibold text-sm leading-tight">
                  Awaiting sales data
                </p>
                <p className="text-xs text-muted">
                  pred {formatZAR(totalPredictedRevenue)}
                </p>
              </>
            ) : (
              <p className="text-text font-bold text-lg leading-tight">
                {formatZAR(totalPredictedRevenue)}
              </p>
            )}
            {mode === 'plan' && !isNeutral && (
              <p className={`text-xs ${revDeltaColor}`}>
                {deltaPrefix}{delta.toFixed(0)}% vs this week's average
              </p>
            )}
            {mode === 'plan' && isNeutral && weekAvg > 0 && (
              <p className="text-xs text-muted">avg</p>
            )}
            {mode === 'review' && hasActuals && acc !== null && (
              <p className={`text-xs font-medium ${accColor}`}>
                Accuracy: {Math.round(acc)}%
              </p>
            )}
          </div>
        </div>

        <DayItems model={model} />

        {/* In review mode show a minimal weather chip so context isn't totally lost */}
        {mode === 'review' && (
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
          </div>
        )}

        <OpenDetailButton label={getDayLabel(calendarDate)} onClick={onClick} />
      </CardContent>
    </Card>
  )
}
