import { forecastDateKey } from '@/lib/date'
import { isOccasionalSeller } from '@/lib/forecastItems'
import { accuracyTextClass } from '@/components/forecasts/accuracyBand'
import { isLoadSheddingAvailable, isWeatherAvailable } from '@/lib/forecastSignals'
import { hasMatchedActuals, type Props } from '@/components/forecasts/day/dayLabels'

export function useDaySummary({ forecast, weekAvg, mode = 'plan', onClick }: Props) {
  const { signals, items, totalPredictedRevenue } = forecast
  const calendarDate = forecastDateKey(forecast)
  const weatherAvailable = isWeatherAvailable(signals.weather)
  const loadSheddingAvailable = isLoadSheddingAvailable(signals)
  const hasActuals = hasMatchedActuals(forecast)
  const actualRevenue = hasActuals && forecast.actualRevenue != null ? forecast.actualRevenue : null

  const delta = weekAvg > 0 ? ((totalPredictedRevenue - weekAvg) / weekAvg) * 100 : 0
  const isNeutral = Math.abs(delta) <= 5
  const revDeltaColor = isNeutral
    ? 'text-muted'
    : delta > 0
    ? 'text-guava-green'
    : 'text-guava-red-text'
  const deltaPrefix = delta > 0 ? '+' : ''

  // ── Plan mode ──────────────────────────────────────────────────────────────
  // Never put a suggested-stock number against a line selling under ~2 a day:
  // backtested error on those exceeds 100%, so the figure is noise dressed as a
  // plan. Today's dashboard groups them separately for the same reason. Judge
  // that on volume, not confidence, which the backend also caps by evidence.
  const top5Plan = [...items]
    .filter((item) => !isOccasionalSeller(item))
    .sort((a, b) => b.predictedQty - a.predictedQty)
    .slice(0, 5)
  // `|| 1` rather than a length check: a non-occasional line can still forecast
  // to 0 after a heavy negative multiplier (stage 6 plus rain), and dividing by
  // that produced `width: NaN%`, which the browser drops — every bar vanished.
  const maxQtyPlan = top5Plan[0]?.predictedQty || 1

  // ── Review mode ────────────────────────────────────────────────────────────
  const top5Review = [...items]
    .sort((a, b) => b.predictedQty - a.predictedQty)
    .slice(0, 5)

  // Accuracy badge colour. Graded by the one shared band so an 82% day card
  // cannot read amber beside an 82% week header reading green.
  const acc = forecast.accuracy ?? null
  const accColor = accuracyTextClass(acc)

  return {
    forecast, weekAvg, mode, onClick, signals, items, totalPredictedRevenue, calendarDate,
    weatherAvailable, loadSheddingAvailable, hasActuals, actualRevenue, delta, isNeutral,
    revDeltaColor, deltaPrefix, top5Plan, maxQtyPlan, top5Review, acc, accColor,
  } as const
}
