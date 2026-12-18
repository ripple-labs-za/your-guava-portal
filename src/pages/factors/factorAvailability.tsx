import { Link } from 'react-router'
import { CalendarClock, Upload } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { Forecast, ForecastFactor } from '@/types'

export function formatPlanName(plan?: string) {
  if (!plan) return 'a higher plan'
  return plan.charAt(0).toUpperCase() + plan.slice(1)
}

export function activeFactorKey(factor: ForecastFactor) {
  return factor.key || factor.label
}

/**
 * How much of an answer the engine has for a day. A closed day's R0 is a real
 * prediction; a day still building history has no prediction at all, so it
 * must never be summed, counted or printed as a rand figure.
 */
export type DayAvailability = 'ready' | 'closed' | 'awaiting_history'

export function dayAvailability(forecast: Forecast): DayAvailability {
  const status = forecast.availability?.status
  if (status === 'closed') return 'closed'
  if (status === 'insufficient_data') return 'awaiting_history'
  return 'ready'
}

/**
 * Replaces the stat grid for a cafe that cannot be forecast yet. Showing "0
 * active factors" next to "R0" reads as a verdict on the cafe; it is really
 * just the absence of history, which is where a new account always starts.
 */
export function FactorsAwaitingHistory({ reason }: { reason: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center">
          <CalendarClock className="h-6 w-6 text-muted" />
        </div>
        <h2 className="text-base font-semibold text-text">Factors are waiting on trading history</h2>
        <p className="mt-2 max-w-lg text-sm text-muted">
          A factor moves a forecast up or down. Until this cafe has enough matching sales history
          to forecast from, there is nothing for a factor to move — so none is active yet, and the
          model has no measured outcomes to learn from.
        </p>
        {reason && (
          <p className="mt-4 max-w-lg rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
            What each day needs: {reason}
          </p>
        )}
        <Button asChild className="mt-5">
          <Link to="/data-health">
            <Upload className="h-4 w-4" />
            Import sales data
          </Link>
        </Button>
        <p className="mt-4 max-w-lg text-xs text-muted">
          The rules below are saved and start applying as soon as the first days can be forecast.
        </p>
      </CardContent>
    </Card>
  )
}
