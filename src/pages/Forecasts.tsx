import { useLocation } from 'react-router'
import { useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, TrendingUp } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import type { Forecast } from '@/types'
import { DayPlanner } from '@/components/forecasts/DayPlanner'
import { WeekPicker } from '@/components/forecasts/WeekPicker'
import { WeekHeader } from '@/components/forecasts/WeekHeader'
import { WeekTrajectoryChart } from '@/components/forecasts/WeekTrajectoryChart'
import { DayCard } from '@/components/forecasts/DayCard'
import { DayDetailDrawer } from '@/components/forecasts/DayDetailDrawer'
import { ItemsHeatmap } from '@/components/forecasts/ItemsHeatmap'
import { formatTrainingDate, dayAvailability, plural, AwaitingHistoryDayCard, AwaitingHistoryPanel } from '@/components/forecasts/PlanStates'
import { usePlanning } from '@/components/forecasts/usePlanning'

export default function Forecasts() {
  const [selectedForecastId, setSelectedForecastId] = useState<string | null>(null)
  const { futureForecasts, pastForecasts, accuracy, weekMeta, loading, loadError, supportingDataError, setReloadKey } = usePlanning()
  // Days the engine actually answered. A closed day belongs here: its R0 is a
  // real prediction. A day still building history does not.
  const usableForecasts = futureForecasts.filter(
    (forecast) => dayAvailability(forecast) !== 'awaiting_history'
  )
  const tradingForecasts = usableForecasts.filter(
    (forecast) => dayAvailability(forecast) !== 'closed'
  )
  const awaitingForecasts = futureForecasts.filter(
    (forecast) => dayAvailability(forecast) === 'awaiting_history'
  )
  // A week whose only "usable" days are closed ones carries no forecast at all:
  // summing it produces R0 for a cafe that has never traded. A genuinely
  // all-closed week (no pending days) is still a real answer and stays.
  const allForecastsInsufficient =
    futureForecasts.length > 0 && tradingForecasts.length === 0 && awaitingForecasts.length > 0
  const allForecastGenerationFailed =
    futureForecasts.length === 0 &&
    weekMeta?.isPartial === true &&
    (weekMeta.failedDays?.length || 0) > 0
  const weekTotal = usableForecasts.reduce((s, f) => s + (f.totalPredictedRevenue || 0), 0)
  const peakDay = tradingForecasts.reduce(
    (best, f) => (!best || f.totalPredictedRevenue > best.totalPredictedRevenue ? f : best),
    null as Forecast | null
  )
  const [planId, setPlanId] = useState<string>()
  const requestedDate = useLocation().state?.planDate
  const requested = futureForecasts.find(day => forecastDateKey(day).slice(0, 10) === requestedDate)
  const focusedDay = futureForecasts.find(day => day._id === planId) ?? requested ?? tradingForecasts[0] ?? awaitingForecasts[0]
  const focusedIndex = focusedDay ? futureForecasts.indexOf(focusedDay) : -1
  const completeWeek = futureForecasts.length === 7 && !awaitingForecasts.length
  const tradingTotal = tradingForecasts.reduce((s, f) => s + (f.totalPredictedRevenue || 0), 0)
  const weekAvg = tradingForecasts.length > 0 ? tradingTotal / tradingForecasts.length : 0
  // The engine's own words for why a day is missing, so this copy cannot drift
  // from the backend rule that produced it — but per weekday, not one day's
  // reason shown for all seven. Planning builds a Tuesday from Tuesdays, so
  // each weekday is a different distance from being forecastable, and showing
  // the first day's count against every day understates some and overstates
  // others.
  // Grouped by reason, because most weeks every day is the same distance and
  // seven identical sentences is noise rather than detail. When they differ,
  // the difference is the whole point.
  const awaitingByDay = (() => {
    const byReason = new Map<string, string[]>()
    for (const forecast of awaitingForecasts) {
      const reason = forecast.availability?.reason
      if (!reason) continue
      const day = parseDateOnly(forecastDateKey(forecast)).toLocaleDateString('en-ZA', {
        weekday: 'long',
      })
      const days = byReason.get(reason) || []
      if (!days.includes(day)) days.push(day)
      byReason.set(reason, days)
    }
    return [...byReason.entries()].map(([reason, days]) => ({ days, reason }))
  })()
  const awaitingReason = awaitingByDay[0]?.reason || ''
  const hasImportedSales = futureForecasts.some(
    (forecast) => (forecast.trainingData?.transactionCount ?? 0) > 0
  )
  const coverageNote =
    `Weekly total and peak day cover the ${usableForecasts.length} ` +
    `${plural(usableForecasts.length, 'day')} with a forecast. ` +
    `${awaitingForecasts.length} ${plural(awaitingForecasts.length, 'day')} ` +
    `${plural(awaitingForecasts.length, 'is', 'are')} still building history and ` +
    `${plural(awaitingForecasts.length, 'is', 'are')} not counted.`
  const oldestTrainingDate = futureForecasts
    .map((forecast) => forecast.trainingData?.latestSaleDate ?? forecast.trainingData?.lastTransactionDate)
    .filter((date): date is string => Boolean(date))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0]
  const worstStaleDays = futureForecasts
    .map((f) => f.trainingData?.staleDays)
    .filter((days): days is number => typeof days === 'number')
    .sort((a, b) => b - a)[0]
  const showStaleDataNotice = oldestTrainingDate != null && worstStaleDays != null && worstStaleDays > 30

  // Stable across renders: the drawer saves the element to return focus to when
  // this effect mounts, so a fresh closure on every parent render tore the
  // effect down mid-interaction and threw a keyboard user back to the top of
  // the dialog.
  const closeDrawer = useCallback(() => setSelectedForecastId(null), [])

  // The week payload starts at the cafe's own calendar today, which is the only
  // trustworthy source for "today" — the device clock is not the cafe's.
  const cafeTodayKey = futureForecasts[0] ? forecastDateKey(futureForecasts[0]) : undefined

  // Look up selected forecast from either array
  const selectedForecast =
    selectedForecastId != null
      ? [...futureForecasts, ...pastForecasts].find((f) => f._id === selectedForecastId) ?? null
      : null

  return (
    <AppLayout title="Planning">
      <div className="space-y-6">
        <div className="sr-only">
          <TrendingUp className="w-4 h-4 text-guava-red-text" />
          7-day rolling sales forecast · Updated daily
        </div>

        {loading && (
          <div className="space-y-4" role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Loading this week&apos;s forecast</span>
            <Skeleton className="h-16 sm:h-18 rounded-2xl" />
            <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4">
              <Skeleton className="h-96 rounded-2xl" />
              <Skeleton className="h-72 rounded-2xl" />
            </div>
          </div>
        )}

        {!loading && loadError && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-4" role="alert">
            <p className="text-sm text-danger">{loadError}</p>
            <Button className="mt-3" type="button" variant="outline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        )}

        {!loading && !loadError && allForecastGenerationFailed && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-4" role="alert">
            <p className="text-sm text-danger">
              No forecast days could be generated. Your uploaded sales data is still safe.
            </p>
            <Button className="mt-3" type="button" variant="outline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        )}

        {!loading && !loadError && !allForecastGenerationFailed && (futureForecasts.length === 0 || allForecastsInsufficient) && (
          <AwaitingHistoryPanel
            firstDay={futureForecasts[0]}
            reason={awaitingReason}
            perDay={awaitingByDay}
            hasImportedSales={hasImportedSales}
          />
        )}

        {!loading && !loadError && focusedDay && (
          <DayPlanner days={futureForecasts} selected={focusedDay} select={setPlanId} />
        )}

        {!loading && !loadError && !allForecastsInsufficient && usableForecasts.length > 0 && (
          <>
            {weekMeta?.isPartial && (
              <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
                Only {weekMeta.generatedDays} of {weekMeta.expectedDays} forecast days are available.
                Do not treat this as a complete weekly plan. Try again before ordering or staffing.
              </div>
            )}
            {supportingDataError && (
              <div className="rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-4 py-3 text-sm text-guava-yellow" role="status">
                Forecasts are current, but recent comparisons or accuracy metrics are temporarily unavailable.
              </div>
            )}
            <h2 className="text-xl font-semibold">Weekly outlook</h2>
            <WeekHeader
              weekTotal={weekTotal}
              peakDay={peakDay}
              accuracy={accuracy?.avgAccuracy ?? null}
              matchedDays={accuracy ? accuracy.forecasts?.length ?? 0 : null}
              basis={accuracy?.basis ?? null}
              itemAccuracy={accuracy?.avgItemAccuracy ?? null}
              itemAccuracyDays={accuracy?.itemAccuracyDays}
              excludedInsufficientDays={accuracy?.excludedInsufficientDays}
              excludedDefaultHoursDays={accuracy?.excludedDefaultHoursDays}
              basisNote={accuracy?.basisNote ?? null}
            />
            {/* Say what the headline figures are drawn from. Without this the
                total reads as a whole week even when part of it is still
                building history. */}
            {awaitingForecasts.length > 0 && (
              <p className="text-muted text-xs" role="status">
                {coverageNote}
              </p>
            )}
            {showStaleDataNotice && oldestTrainingDate && (
              <div className="rounded-lg border border-guava-yellow/30 bg-guava-yellow/10 px-4 py-3">
                <p className="text-guava-yellow text-sm font-medium">Forecast data is getting stale</p>
                <p className="text-muted text-xs mt-1">
                  Some days are based on sales history ending as early as {formatTrainingDate(oldestTrainingDate)}.
                  Upload newer transactions before relying on these numbers for ordering or staffing.
                </p>
              </div>
            )}
            {peakDay && futureForecasts.length === 7 && (
              <WeekPicker days={futureForecasts} peak={peakDay} open={setSelectedForecastId} selected={focusedDay?._id} onSelect={setPlanId} />
            )}
            <details className="rounded-2xl bg-surface px-5 open:pb-4" open={!peakDay || futureForecasts.length !== 7 || awaitingForecasts.length > 0}>
              <summary className="cursor-pointer py-4 font-semibold">Daily breakdown</summary>
              {/* This week's plan */}
              <div className="space-y-3">
                {completeWeek && focusedDay && (
                  <div className="flex items-center justify-between gap-2">
                    <Button variant="outline" aria-label="Previous forecast day" disabled={focusedIndex === 0}
                      onClick={() => setPlanId(futureForecasts[focusedIndex - 1]._id)}><ChevronLeft /></Button>
                    <h2 className="font-semibold" aria-live="polite">
                      {parseDateOnly(forecastDateKey(focusedDay)).toLocaleDateString('en-ZA', {
                        weekday: 'long', day: 'numeric', month: 'short',
                      })}
                    </h2>
                    <Button variant="outline" aria-label="Next forecast day" disabled={focusedIndex === futureForecasts.length - 1}
                      onClick={() => setPlanId(futureForecasts[focusedIndex + 1]._id)}><ChevronRight /></Button>
                  </div>
                )}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
                  {(completeWeek && focusedDay ? [focusedDay] : futureForecasts).map((f) =>
                    dayAvailability(f) === 'awaiting_history' ? (
                      <AwaitingHistoryDayCard key={f._id} forecast={f} />
                    ) : (
                      <DayCard
                        key={f._id}
                        forecast={f}
                        weekAvg={weekAvg}
                        mode="plan"
                        onClick={() => setSelectedForecastId(f._id)}
                      />
                    )
                  )}
                </div>
              </div>
            </details>
            <details className="rounded-2xl bg-surface px-5 open:pb-4">
              <summary className="cursor-pointer py-4 font-semibold">Sales history and outlook</summary>
              <WeekTrajectoryChart
                futureForecasts={usableForecasts}
                pastForecasts={pastForecasts}
                todayDateKey={cafeTodayKey}
              />
            </details>
            {/* Last week's results */}
            <div className="space-y-3">
              <div>
                <h2 className="text-text text-base font-semibold">Last week's results</h2>
                <p className="text-muted text-xs mt-0.5">
                  Predicted vs actual — see where we missed
                </p>
              </div>
              {pastForecasts.length === 0 ? (
                <p className="text-muted text-sm py-4">
                  No past forecasts yet — your first comparison will appear once today's predictions
                  can be checked against tomorrow's data.
                </p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
                  {pastForecasts.map((f) => (
                    <DayCard
                      key={f._id}
                      forecast={f}
                      weekAvg={weekAvg}
                      mode="review"
                      onClick={() => setSelectedForecastId(f._id)}
                    />
                  ))}
                </div>
              )}
            </div>

            <ItemsHeatmap forecasts={usableForecasts} />
          </>
        )}

        {selectedForecast && (
          <DayDetailDrawer
            forecast={selectedForecast}
            weekAvg={weekAvg}
            onClose={closeDrawer}
          />
        )}
      </div>
    </AppLayout>
  )
}
