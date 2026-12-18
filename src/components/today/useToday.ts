import { useState, useCallback, useEffect, useMemo } from 'react'
import { type SetupItem } from '@/components/SetupChecklistCard'
import api from '@/lib/api'
import type { Forecast, TransactionStats } from '@/types'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import { formatZAR } from '@/lib/money'
import { isWeatherAvailable, signalFix, weatherUnavailableReason } from '@/lib/forecastSignals'
import { getDayLabel, formatDate } from './Summary'

export function useToday() {
  const [fallbackForecast, setFallbackForecast] = useState<Forecast | null>(null)
  const [weekForecasts, setWeekForecasts] = useState<Forecast[]>([])
  const [stats, setStats] = useState<TransactionStats | null>(null)
  const [locationLabel, setLocationLabel] = useState('Cafe location')
  const [forecastLoadFailed, setForecastLoadFailed] = useState(false)
  const [statsLoadFailed, setStatsLoadFailed] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [hasData, setHasData] = useState(true)
  const [cafeSetup, setCafeSetup] = useState<{ locationSet: boolean; hoursSet: boolean } | null>(null)
  const [selectedDayIdx, setSelectedDayIdx] = useState(0)
  const [reloadToken, setReloadToken] = useState(0)

  const reload = useCallback(() => setReloadToken((current) => current + 1), [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setIsLoading(true)
      setForecastLoadFailed(false)
      setStatsLoadFailed(false)
      try {
        const [weekRes, statsRes, cafeRes] = await Promise.all([
          api.get('/forecasts/week')
            .then((res) => ({ res, failed: false }))
            .catch(() => ({ res: null, failed: true })),
          api.get('/transactions/stats')
            .then((res) => ({ res, failed: false }))
            .catch(() => ({ res: null, failed: true })),
          api.get('/cafe/me').catch(() => null),
        ])

        let todayFallback: Forecast | null = null
        let todayFailed = false
        const loadedWeek = Array.isArray(weekRes.res?.data?.forecasts) ? weekRes.res.data.forecasts : []

        if (loadedWeek.length === 0) {
          try {
            const todayRes = await api.get('/forecasts/today')
            todayFallback = todayRes.data?.forecast || null
          } catch {
            todayFailed = true
          }
        }

        if (cancelled) return

        const loadedStats = statsRes.res?.data?.stats || null
        const cafe = cafeRes?.data?.cafe
        const hasSetupMetadata = cafe && ('location' in cafe || typeof cafe.tradingHoursSaved === 'boolean' || Array.isArray(cafe.tradingHours))
        setCafeSetup(hasSetupMetadata ? {
          locationSet: Boolean(cafe.location?.city?.trim() ||
            (Number.isFinite(cafe.location?.lat) && Number.isFinite(cafe.location?.lng))),
          hoursSet: cafe.tradingHoursSaved === true ||
            (cafe.tradingHoursSaved !== false && (cafe.tradingHours?.length || 0) > 0),
        } : null)
        const nextLocationLabel = [cafe?.location?.address, cafe?.location?.city].filter(Boolean).join(', ')

        setWeekForecasts(loadedWeek)
        setFallbackForecast(todayFallback)
        setForecastLoadFailed(
          loadedWeek.length === 0 && !todayFallback && (weekRes.failed || todayFailed)
        )
        setStatsLoadFailed(statsRes.failed)
        setSelectedDayIdx((current) => (
          loadedWeek.length === 0 ? 0 : Math.min(current, loadedWeek.length - 1)
        ))
        setStats(loadedStats)
        setLocationLabel(nextLocationLabel || cafe?.name || 'Cafe location')

        const forecastHasItems = (loadedWeek[0]?.items.length || todayFallback?.items.length || 0) > 0
        setHasData(statsRes.failed || (loadedStats?.totalTransactions || 0) > 0 || forecastHasItems)
      } catch {
        if (!cancelled) {
          setForecastLoadFailed(true)
          setHasData(false)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const activeForecast = weekForecasts[selectedDayIdx] || fallbackForecast
  const activeForecastHasItems = (activeForecast?.items.length ?? 0) > 0
  const topItem = activeForecast?.items.length
    ? activeForecast.items.reduce((a, b) => a.predictedQty > b.predictedQty ? a : b)
    : undefined
  // The backend stores only the 25 largest lines but accumulates revenue and
  // `forecastCoverage.totalPredictedQty` over every forecastable item. Summing
  // the stored array put a short Total Items beside a complete Forecast Revenue
  // — two headline numbers computed over different item sets, with nothing on
  // screen to reconcile them.
  const coverage = activeForecast?.forecastCoverage
  const totalItems =
    typeof coverage?.totalPredictedQty === 'number'
      ? coverage.totalPredictedQty
      : activeForecast?.items.reduce((sum, i) => sum + i.predictedQty, 0) ?? 0
  // The two settings a cafe can finish its first upload without, both of which
  // quietly cost it forecast quality. Derived from the week already loaded, so
  // there is no extra request and no second source of truth: the weather
  // signal is what knows the coordinates are missing, and the engine is what
  // knows a closed day contradicts the sales record.
  const setupItems = useMemo<SetupItem[]>(() => {
    const items: SetupItem[] = []
    const anyDay = weekForecasts[0] || fallbackForecast
    const weatherFix = anyDay && !isWeatherAvailable(anyDay.signals.weather)
      ? signalFix(weatherUnavailableReason(anyDay.signals.weather))
      : null
    if (weatherFix && cafeSetup?.locationSet !== false) {
      items.push({
        id: 'location',
        label: "Set your cafe's location so weather can adjust forecasts",
        href: weatherFix.to,
      })
    }
    const contradicted = weekForecasts.find((f) => f.availability?.contradictsHistory)
    if (contradicted && cafeSetup?.hoursSet !== false) {
      // Name the weekday. "A day is set to closed" makes the owner hunt for
      // which switch, on a screen with seven of them.
      const dayName = parseDateOnly(forecastDateKey(contradicted)).toLocaleDateString('en-ZA', {
        weekday: 'long',
      })
      items.push({
        id: 'hours',
        label: `${dayName} is set to closed but you had sales — check trading hours`,
        href: '/settings?section=general',
      })
    }
    return items
  }, [weekForecasts, fallbackForecast, cafeSetup?.locationSet, cafeSetup?.hoursSet])

  const isClosedDay = activeForecast?.availability?.status === 'closed'
  const isAwaitingHistory = activeForecast?.availability?.status === 'insufficient_data'
  // Average the week over trading days only, as Planning does. A closed day is
  // not a R0 day, and the historical stats average spreads revenue over the
  // whole calendar span, so either would drag the figure well under a real day.
  // A day still building history is not a R0 day either — it is the absence of
  // a prediction, and Planning already refuses to sum it.
  const tradingForecasts = weekForecasts.filter(
    (wf) =>
      wf.availability?.status !== 'closed' && wf.availability?.status !== 'insufficient_data'
  )
  const tradingDayAvg = tradingForecasts.length > 0
    ? tradingForecasts.reduce((sum, wf) => sum + (wf.totalPredictedRevenue || 0), 0) / tradingForecasts.length
    : null
  const kpis = [
    {
      label: 'Forecast Revenue',
      // R0 on a day the engine could not answer is not a forecast of nothing,
      // and this is the most prominent figure on the screen. Planning refuses
      // to print it; Today must not print it either. Planning's rule (#109): a day still building history has no figure at all,
      // not a rough one, so Today shows none whatever the engine's provisional total is.
      value:
        activeForecast && !isAwaitingHistory
          ? formatZAR(activeForecast.totalPredictedRevenue)
          : '-',
      sub:
        isAwaitingHistory
          ? 'Not enough history for this day yet'
          : tradingDayAvg != null
            ? `This week's average: ${formatZAR(tradingDayAvg)}/day`
            : undefined,
    },
    {
      label: 'Forecast Day',
      // Use the cafe-local calendar key, not the stored instant. A forecast for
      // 14 Aug is stored at local midnight (22:00 UTC on the 13th), and
      // parseDateOnly matches the leading YYYY-MM-DD of that ISO string, so
      // reading `.date` here labelled every forecast with the previous day.
      value: activeForecast ? formatDate(parseDateOnly(forecastDateKey(activeForecast))) : '-',
      sub: activeForecast ? getDayLabel(parseDateOnly(forecastDateKey(activeForecast))) : undefined,
    },
    {
      label: 'Top Item',
      value: topItem ? topItem.itemName : '-',
      sub: topItem ? `${topItem.predictedQty} units predicted` : undefined,
    },
    {
      label: 'Total Items',
      value: activeForecast && !isAwaitingHistory ? Math.round(totalItems).toLocaleString() : '-',
      sub: coverage?.itemCount
        ? `across ${coverage.itemCount} forecast ${coverage.itemCount === 1 ? 'line' : 'lines'}`
        : stats
          ? `${stats.totalTransactions.toLocaleString()} historical transactions`
          : undefined,
    },
  ]

  return { kpis, setupItems, activeForecast, weekForecasts, isClosedDay, isAwaitingHistory,
    isLoading, selectedDayIdx, setSelectedDayIdx, activeForecastHasItems, statsLoadFailed,
    forecastLoadFailed, reload, hasData, cafeSetup, locationLabel }
}
