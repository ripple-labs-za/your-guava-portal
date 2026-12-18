import type { Forecast, ForecastItem } from '@/types'
import { parseDateOnly } from '@/lib/date'

export function getDayLabel(dateStr: string): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = parseDateOnly(dateStr)
  target.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return target.toLocaleDateString('en-ZA', { weekday: 'long' })
}

export function fullDate(dateStr: string): string {
  return parseDateOnly(dateStr).toLocaleDateString('en-ZA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Inventory keyword rollup
export const COFFEE_KEYWORDS = ['flat white', 'cappuccino', 'long white', 'espresso', 'cortado', 'americano', 'mocha', 'latte', 'pour over']
export const COLD_KEYWORDS = ['iced', 'cold brew']
export const FOOD_KEYWORDS = ['muffin', 'brownie', 'cookie', 'sandwich', 'cake', 'croissant']
export const WATER_KEYWORDS = ['water', 'still', 'sparkling']
export const SHOW_INVENTORY_ROLLUP = false

export const CONFIDENCE_LABEL: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' }

export function matchesAny(name: string, keywords: string[]): boolean {
  const lower = name.toLowerCase()
  return keywords.some((k) => lower.includes(k))
}

export function hasMatchedActuals(forecast: Forecast): boolean {
  return Boolean(
    forecast.actualsUpdatedAt ||
    (forecast.actualTransactionCount != null && forecast.actualTransactionCount > 0) ||
    (forecast.accuracy != null && forecast.items.some((item) => item.actualQty != null))
  )
}

export interface InventoryRollup {
  coffee: number
  cold: number
  food: number
  water: number
}

export function computeInventory(items: Forecast['items']): InventoryRollup {
  const rollup: InventoryRollup = { coffee: 0, cold: 0, food: 0, water: 0 }
  for (const item of items) {
    const stock = item.suggestedStock
    if (stock == null) continue
    if (matchesAny(item.itemName, COFFEE_KEYWORDS)) rollup.coffee += stock
    else if (matchesAny(item.itemName, COLD_KEYWORDS)) rollup.cold += stock
    else if (matchesAny(item.itemName, FOOD_KEYWORDS)) rollup.food += stock
    else if (matchesAny(item.itemName, WATER_KEYWORDS)) rollup.water += stock
  }
  return rollup
}

export interface ReviewRow extends ForecastItem {
  actual: number | null
  /** Units sold against a prediction of zero — a miss with no percentage. */
  missedUnits: number
  pct: number | null
}

/**
 * Ranks the day's items by how badly the forecast was wrong.
 *
 * Predicting 0 and selling 40 is the largest miss the model can make, and it
 * is the one the review screen used to be unable to show: the percentage
 * divides by the prediction, so it was forced to 0 and the row sorted to the
 * bottom. An owner reading "What we missed" was told the day went fine while a
 * whole line ran out.
 */
export function buildReviewRows(items: ForecastItem[], hasActuals: boolean): ReviewRow[] {
  return items
    .map((item) => {
      const actual = hasActuals && item.actualQty != null ? item.actualQty : null
      const missedUnits = actual != null && item.predictedQty === 0 ? actual : 0
      const pct =
        actual != null && item.predictedQty > 0
          ? ((actual - item.predictedQty) / item.predictedQty) * 100
          : null
      return { ...item, actual, missedUnits, pct }
    })
    .sort((a, b) => {
      if (a.missedUnits !== b.missedUnits) return b.missedUnits - a.missedUnits
      const aPct = a.pct == null ? -1 : Math.abs(a.pct)
      const bPct = b.pct == null ? -1 : Math.abs(b.pct)
      return bPct - aPct
    })
}

export interface Props {
  forecast: Forecast
  weekAvg: number
  onClose: () => void
}
