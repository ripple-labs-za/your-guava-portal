import { Link } from 'react-router'
import { CalendarClock, Upload } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { addLocalDays, forecastDateKey, parseDateOnly } from '@/lib/date'
import type { Forecast } from '@/types'

export function formatTrainingDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * How much of an answer the engine has for a day.
 *
 * A `closed` day and a day still building history both come back as R0, but
 * they mean opposite things: the first is a real prediction (nobody is
 * trading), the second is the absence of one. Only the first may be summed,
 * charted or shown as a rand figure.
 */
type DayAvailability = 'ready' | 'closed' | 'awaiting_history'

export function dayAvailability(forecast: Forecast): DayAvailability {
  const status = forecast.availability?.status
  if (status === 'closed') return 'closed'
  if (status === 'insufficient_data') return 'awaiting_history'
  // Forecasts stored before availability existed carry no status; they were
  // only ever written for days the engine could answer.
  return 'ready'
}

export function dayName(forecast: Forecast): string {
  return parseDateOnly(forecastDateKey(forecast)).toLocaleDateString('en-ZA', { weekday: 'long' })
}

export function dayDate(forecast: Forecast): string {
  return parseDateOnly(forecastDateKey(forecast)).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
  })
}

// Use the start of the cafe's forecast week so a future selection never
// sends an owner looking for sales that have not happened yet.
export function salesRangeHint(firstDay?: Forecast) {
  const date = firstDay && parseDateOnly(forecastDateKey(firstDay))
  if (!date || !Number.isFinite(date.getTime())) return 'Try exporting the last four weeks of sales.'
  const format = (days: number) => addLocalDays(date, days).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short',
  })
  return `Try exporting sales from ${format(-28)} to ${format(-1)}.`
}

export const AWAITING_HISTORY_FALLBACK =
  'There are not yet enough matching trading days on record to forecast this day.'

export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm
}

/**
 * Stands in for a day the engine cannot answer, in its normal place in the
 * week. Deliberately carries no rand figure: R0 here would read as "you will
 * take nothing", which is not what the engine said.
 */
export function AwaitingHistoryDayCard({ forecast }: { forecast: Forecast }) {
  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-text font-semibold text-sm">{dayName(forecast)}</p>
            <p className="text-muted text-xs">{dayDate(forecast)}</p>
          </div>
          <Badge variant="outline">Building history</Badge>
        </div>
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-3">
          <p className="text-sm font-medium text-text">No forecast for this day yet</p>
          <p className="mt-1 text-xs text-muted">
            {forecast.availability?.reason || AWAITING_HISTORY_FALLBACK}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * The whole-week state for a cafe that has not traded long enough yet. This is
 * an expected stage of onboarding, not a failure, so it reads as a status and
 * ends on the one action that moves it forward.
 */
export function AwaitingHistoryPanel({
  firstDay,
  reason,
  perDay,
  hasImportedSales,
}: {
  firstDay?: Forecast
  reason: string
  /** One entry per distinct reason, naming the weekdays it covers. */
  perDay: { days: string[]; reason: string }[]
  hasImportedSales: boolean
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center">
          <CalendarClock className="h-6 w-6 text-muted" />
        </div>
        <h2 className="text-text text-base font-semibold">Not enough trading history yet</h2>
        <p className="mt-2 max-w-lg text-sm text-muted">
          Planning builds each day from the same weekday in earlier weeks — a Tuesday from
          previous Tuesdays.{' '}
          {hasImportedSales
            ? 'Your sales are on record, but not enough matching weekdays have accumulated yet.'
            : 'No sales have been imported for this cafe yet, so there is nothing to build from.'}
        </p>
        {perDay.length > 0 ? (
          <div className="mt-4 w-full max-w-lg rounded-lg border border-border bg-surface-2 px-3 py-2 text-left">
            <p className="text-xs font-medium text-text">What each day is still waiting for</p>
            <ul className="mt-1.5 space-y-1">
              {perDay.map((entry) => (
                <li key={entry.reason} className="text-xs text-muted">
                  <span className="font-medium text-text">{entry.days.join(', ')}</span>
                  {' — '}
                  {entry.reason}
                </li>
              ))}
            </ul>
          </div>
        ) : reason ? (
          <p className="mt-4 max-w-lg rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
            What each day needs: {reason}
          </p>
        ) : null}
        <p className="mt-5 text-sm font-medium text-text">{salesRangeHint(firstDay)}</p>
        <Button asChild className="mt-3">
          <Link to="/data-health">
            <Upload className="h-4 w-4" />
            Import sales data
          </Link>
        </Button>
        <p className="mt-4 max-w-lg text-xs text-muted">
          Already imported some of these dates? Guava skips duplicate sales.
        </p>
      </CardContent>
    </Card>
  )
}
