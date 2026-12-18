import { ChevronRight } from '@/components/ui/glyphs'
import type { Forecast } from '@/types'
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

export function formatDate(dateStr: string): string {
  return parseDateOnly(dateStr).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
  })
}

export function deltaColor(pct: number): string {
  const abs = Math.abs(pct)
  if (abs <= 5) return 'text-guava-green'
  if (abs <= 15) return 'text-guava-yellow'
  return 'text-guava-red-text'
}

export function hasMatchedActuals(forecast: Forecast): boolean {
  return Boolean(
    forecast.actualsUpdatedAt ||
    (forecast.actualTransactionCount != null && forecast.actualTransactionCount > 0) ||
    (forecast.accuracy != null && forecast.items.some((item) => item.actualQty != null))
  )
}

/**
 * The card's own "open this day" control.
 *
 * The card used to be the button: `role="button"` on the container. That role
 * is Children Presentational, so every number inside it — predicted revenue,
 * the top five items with their suggested stock, the accuracy, the signal
 * badges — was stripped from the accessibility tree. A screen-reader user
 * arrowing the week heard "Open forecast details for Tuesday, button" seven
 * times and none of the figures they order stock against.
 */
export function OpenDetailButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      aria-label={`Open forecast details for ${label}`}
      className="inline-flex items-center gap-1 rounded-md border border-border bg-sheet px-2 py-1 text-xs font-medium text-muted transition-colors hover:border-rule hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green"
    >
      View detail
      <ChevronRight className="h-3 w-3" />
    </button>
  )
}

export interface Props {
  forecast: Forecast
  weekAvg: number
  mode?: 'plan' | 'review'
  onClick: () => void
}
