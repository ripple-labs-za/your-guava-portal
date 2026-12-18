import { useEffect, useRef } from 'react'
import { forecastBasisSentence } from '@/components/forecasts/forecastBasis'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import { isOccasionalSeller } from '@/lib/forecastItems'
import { hasMatchedActuals, computeInventory, buildReviewRows, type Props } from '@/components/forecasts/detail/dayReview'

export function useDayDetails({ forecast, weekAvg, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const { items, totalPredictedRevenue } = forecast
  const calendarDate = forecastDateKey(forecast)
  const isClosed = forecast.availability?.status === 'closed'

  // Determine if this is a past day
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const forecastDate = parseDateOnly(calendarDate)
  forecastDate.setHours(0, 0, 0, 0)
  const isPast = forecastDate < today

  // Save and restore focus exactly once per open. Tying this to `onClose` meant
  // every re-render of the page behind the drawer tore the effect down, threw
  // focus back to the top of the dialog, and overwrote the element we have to
  // return focus to on close.
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()
    return () => {
      previousFocus?.focus()
    }
  }, [])

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeRef.current()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const delta = weekAvg > 0 ? ((totalPredictedRevenue - weekAvg) / weekAvg) * 100 : 0
  const isNeutral = Math.abs(delta) <= 5
  const deltaColor = isNeutral ? 'text-muted' : delta > 0 ? 'text-guava-green' : 'text-guava-red-text'
  const deltaPrefix = delta > 0 ? '+' : ''

  // ── Past (review) mode helpers ─────────────────────────────────────────────
  const hasActuals = hasMatchedActuals(forecast)
  const actualRevenue = hasActuals && forecast.actualRevenue != null ? forecast.actualRevenue : null

  const revDelta =
    actualRevenue != null && totalPredictedRevenue > 0
      ? ((actualRevenue - totalPredictedRevenue) / totalPredictedRevenue) * 100
      : null

  const reviewRows = buildReviewRows(items, hasActuals)

  // Worst misses: an unforecast line first, then anything more than 15% out.
  const worstMiss = reviewRows
    .filter((row) => row.actual != null && (row.missedUnits > 0 || Math.abs(row.pct ?? 0) > 15))
    .slice(0, 3)

  // ── Plan mode helpers ──────────────────────────────────────────────────────
  const sortedItems = [...items].sort((a, b) => b.predictedQty - a.predictedQty)
  // The drawer is where an owner builds an order, so it must not be the one
  // surface that prints a stock instruction against a line selling under two a
  // day. Today and the day cards already split these out.
  const plannedItems = sortedItems.filter((item) => !isOccasionalSeller(item))
  const occasionalItems = sortedItems.filter((item) => isOccasionalSeller(item))
  const showConfidence = items.some((item) => item.confidence != null)
  // W-02: when no buffer applies (e.g. Starter has no stock factor), suggested stock equals the prediction; hide it.
  const showSuggested = items.some((item) => item.suggestedStock != null && item.suggestedStock !== item.predictedQty)
  const coverage = forecast.forecastCoverage
  const itemsTruncated =
    coverage != null &&
    typeof coverage.itemCount === 'number' &&
    typeof coverage.storedItemCount === 'number' &&
    coverage.storedItemCount < coverage.itemCount
  const inventory = computeInventory(items)
  const basis = isPast ? null : forecastBasisSentence(forecast)

  return {
    forecast, weekAvg, onClose, dialogRef, totalPredictedRevenue, calendarDate, isClosed,
    isPast, delta, isNeutral, deltaColor, deltaPrefix, hasActuals, actualRevenue, revDelta,
    reviewRows, worstMiss, sortedItems, plannedItems, occasionalItems, showConfidence,
    showSuggested, coverage, itemsTruncated, inventory, basis,
  } as const
}
