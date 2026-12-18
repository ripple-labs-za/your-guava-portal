import { salesRangeHint } from '@/components/forecasts/PlanStates'
import { preload } from 'react-dom'
import { ClosedDayNotice } from '@/components/forecasts/ClosedDayNotice'
import { SetupChecklistCard } from '@/components/SetupChecklistCard'
import { CafeSetupPrompt } from '@/components/CafeSetupPrompt'
import { Link } from 'react-router'
import { Upload } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import { formatZAR } from '@/lib/money'
import { accuracyBadgeVariant } from '@/components/forecasts/accuracyBand'
import { useToday } from '@/components/today/useToday'
import { ForecastSummary, formatDate, getDayLabel } from '@/components/today/Summary'
import { PredictedOutput } from '@/components/today/Prep'
import { ImpactFactorsCard, ForecastStatusCard } from '@/components/today/ContextCards'

export default function Dashboard() {
  const { kpis, setupItems, activeForecast, weekForecasts, isClosedDay, isAwaitingHistory,
    isLoading, selectedDayIdx, setSelectedDayIdx, activeForecastHasItems, statsLoadFailed,
    forecastLoadFailed, reload, hasData, cafeSetup, locationLabel } = useToday()
  // Load the hero alongside the data request, before the product images compete for bandwidth.
  if (isLoading) preload('/art/morning.webp', { as: 'image', fetchPriority: 'high' })
  const planDate = activeForecast && forecastDateKey(activeForecast).slice(0, 10)
  const setupPrompt = cafeSetup ? <CafeSetupPrompt {...cafeSetup} /> : null

  // Empty state
  if (!isLoading && !hasData) {
    return (
      <AppLayout title="Today">
        <section className="mx-auto flex max-w-xl flex-col items-center px-2 py-6 text-center sm:py-14">
          <img className="first-sales" width="720" height="720" src="/art/studio/sales.webp" alt="" />
          <h2 className="text-balance text-3xl font-semibold tracking-tight">See what to prep tomorrow</h2>
          <p className="mt-3 max-w-sm text-balance leading-relaxed text-muted">
            Start with three weeks or more of sales from your till. Guava will show you what to make and how much.
          </p>
          <Button asChild variant="success" className="mt-6 min-h-12 px-8 bg-guava-green text-on-action">
            <Link to="/data-health"><Upload className="size-4" />Import sales</Link>
          </Button>
          <p className="mt-3 text-sm text-muted">CSV or Excel · You can add more history later</p>
          {cafeSetup && (!cafeSetup.locationSet || !cafeSetup.hoursSet) && (
            <details className="mt-7 w-full max-w-md border-t border-border pt-3 text-sm">
              <summary className="cursor-pointer py-3 font-medium">Optional café settings</summary>
              <div className="flex flex-wrap justify-center gap-x-5 text-brand">
                {!cafeSetup.locationSet && <Link className="py-3" to="/settings?section=general&edit=cafe&from=first-import">Set café location</Link>}
                {!cafeSetup.hoursSet && <Link className="py-3" to="/settings?section=general&edit=hours&from=first-import">Set trading hours</Link>}
              </div>
            </details>
          )}
        </section>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Today">
      <div className="daily-grid">
      <div className="min-w-0" role={isLoading ? 'status' : undefined} aria-busy={isLoading || undefined}>
        {isLoading ? (
          <>
            <span className="sr-only">Loading today&apos;s forecast</span>
            <Skeleton className="h-44 lg:h-58 rounded-[1.25rem]" />
          </>
        ) : <ForecastSummary metrics={kpis} showArt={!!activeForecast && !isClosedDay && !isAwaitingHistory} />}
      </div>
      <section className="week-picker">
        <div className="hidden lg:flex justify-between items-center">
          <h2 className="text-lg font-semibold">Next 7 days</h2>
          <Link to="/planning" state={{ planDate }} className="text-brand text-sm">Planning</Link>
        </div>
      {/* Day Selector. Selection used to be carried by colour alone: no
          aria-pressed, no group name, no announcement, and the whole page below
          silently rewrote itself on every press. */}
      <div
        className="day-options"
        role="group"
        aria-label="Forecast day"
      >
        {weekForecasts.length > 0
          ? weekForecasts.map((wf, idx) => {
              const d = parseDateOnly(forecastDateKey(wf))
              const selected = selectedDayIdx === idx
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedDayIdx(idx)}
                  className={cn(
                    'day-option',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green',
                    selected
                      // Solid rather than /40: the alpha border measured 1.93:1
                      // against the page, well under the 3:1 a state indicator
                      // needs, so the only cue that a day was selected failed.
                      ? 'text-brand font-semibold'
                      : 'text-muted hover:text-text'
                  )}
                >
                  {wf.availability?.status !== 'insufficient_data' && wf.availability?.status !== 'closed' &&
                    <span className="daily-bar" aria-hidden="true" style={{height: (wf.totalPredictedRevenue * 78 / Math.max(1, ...weekForecasts.map(f => f.totalPredictedRevenue))) + 'px'}} />}
                  <span className="day-name">{getDayLabel(d)}</span>
                  {/* opacity-70 dropped the date to 3.39:1 on the selected day's
                      tinted ground and 3.94:1 on the unselected one — both under
                      4.5:1, on the smallest text in the product. The date is how
                      an owner knows which day they are ordering for, so it has to
                      be legible; it inherits the button's colour instead. */}
                  <span className="day-date">{formatDate(d)}</span>
                </button>
              )
            })
          : isLoading
            ? Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="skeleton-inset w-full min-w-0 h-12 lg:h-32 rounded-lg" />)
            : null}
      </div>

      </section>
      <div className="min-w-0">
      {/* Pressing a day rewrites the KPIs, the item grid, the weather card and
          the factors card. Say which day is on screen now. */}
      <p className="sr-only" role="status" aria-live="polite">
        {activeForecast
          ? `Showing ${formatDate(parseDateOnly(forecastDateKey(activeForecast)))}`
          : ''}
      </p>

      {!isLoading && !activeForecast && (
        <ForecastStatusCard
          title={statsLoadFailed ? 'Dashboard data unavailable' : forecastLoadFailed ? 'Forecast unavailable' : 'No forecast ready yet'}
          message={
            statsLoadFailed
              ? 'The portal could not verify your transaction history or load a forecast. Try again before treating this as an empty account.'
              : forecastLoadFailed
              ? 'Your sales data is safe, but the forecast could not be loaded just now. Try again in a moment; if it keeps happening, tell us on the Improvements page.'
              : 'Your sales data is available, but there is not enough matched history yet to build today\'s item forecast.'
          }
          action={statsLoadFailed || forecastLoadFailed ? <Button onClick={reload}>Try again</Button> : undefined}
        />
      )}

      {!isLoading && statsLoadFailed && activeForecast && (
        <div className="mb-5 rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-4 py-3 text-sm text-guava-yellow" role="status">
          The forecast loaded, but the historical transaction summary is temporarily unavailable.
        </div>
      )}

      {/* Above the numbers: what the numbers are missing comes before the
          numbers themselves. Dismissible, and per item, so it does not become
          a permanent fixture for someone who has read it. */}
      {!isLoading && <SetupChecklistCard items={setupItems} />}

      {/* The engine flags a day it cannot yet stand behind. Planning already
          says so; Today is the screen people actually order from, so it has to
          say so too rather than presenting the same numbers unqualified. */}
      {!isLoading && activeForecast?.availability?.status === 'insufficient_data' && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-4 py-3 text-sm text-guava-yellow"
        >
          <span className="font-semibold">Not enough history yet.</span>{' '}
          {/* The engine's own words. The old fallback asserted "three
              comparable weeks", but the requirement is dynamic — an owner who
              narrows the history lookback on Factors is chasing a different
              number, and the backend fixed exactly this incoherence. */}
          {activeForecast.availability.reason
            ? `${activeForecast.availability.reason}. `
            : 'This day does not yet have enough comparable trading days of sales. '}
          Guava shows no figures for this day until it has enough history, as Planning does.
        </div>
      )}

      {/* Predicted Output */}
      {!isLoading && activeForecast && (
        <section className="bg-surface rounded-[20px] p-4 sm:p-6">
          <div className={activeForecast.accuracy == null && !isClosedDay ? "sr-only" : "mb-3"}>
            <h2 className="sr-only">
              Predicted Output
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {isClosedDay && <Badge variant="destructive">Closed</Badge>}
              {!isAwaitingHistory && activeForecast.totalPredictedRevenue > 0 && (
                <span className="sr-only">
                  Target {formatZAR(activeForecast.totalPredictedRevenue)}
                </span>
              )}
              {/* Graded, not always green: a 41% day used to wear the same
                  success badge as a 94% one, on the screen people order from.
                  And `accuracy && ...` rendered a bare `0` glyph for a zero. */}
              {activeForecast.accuracy != null && (
                <Badge variant={accuracyBadgeVariant(activeForecast.accuracy)} className="text-xs">
                  {activeForecast.accuracy}% accuracy
                </Badge>
              )}
            </div>
          </div>
          {/* A closed day has no items because nobody is trading, not because
              history is thin. Say so, as Planning does, with the engine's reason. */}
          {isClosedDay ? (
            activeForecast.availability?.contradictsHistory ? (
              /* Today is the screen people order from. A zero here that the
                 cafe's own sales contradict has to read as a broken setting
                 with a way out, not as a day off. */
              <ClosedDayNotice availability={activeForecast.availability} />
            ) : (
              <ForecastStatusCard
                title="No trading forecast"
                message={activeForecast.availability?.reason || 'This café is closed for the day.'}
              />
            )
          ) : isAwaitingHistory ? (
            <ForecastStatusCard
              title="No item figures yet"
              action={<Link to="/data-health" className="text-brand inline-flex items-center min-h-11">Import sales</Link>}
              message={salesRangeHint(weekForecasts[0] || activeForecast)}
            />
          ) : activeForecastHasItems ? (
            <PredictedOutput items={activeForecast.items} coverage={activeForecast.forecastCoverage} />
          ) : (
            <ForecastStatusCard
              title="No item predictions for this day"
              message="Guava has transaction history, but not enough matching day-of-week item history for this selected day yet. Uploading more POS data will improve this."
            />
          )}

          {/* Signals strip */}
          <div className="flex flex-wrap gap-2 mt-4">
            {activeForecast.signals.isPayday && (
              <div className="flex items-center gap-1.5 bg-guava-green/10 border border-guava-green/20 rounded-md px-3 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-guava-green" />
                <span className="text-guava-green text-xs font-medium">Payday</span>
              </div>
            )}
            {activeForecast.signals.isPublicHoliday && (
              <div className="flex items-center gap-1.5 bg-guava-red/10 border border-guava-red/20 rounded-md px-3 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-guava-red" />
                <span className="text-guava-red-text text-xs font-medium">Public Holiday</span>
              </div>
            )}
            {activeForecast.signals.events && activeForecast.signals.events.length > 0 && (
              <div className="flex items-center gap-1.5 bg-info/10 border border-info/20 rounded-md px-3 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-info" />
                <span className="text-info text-xs font-medium">
                  {activeForecast.signals.events[0].name}
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {isLoading && (
        <div className="rounded-[1.25rem] bg-surface p-6 loading-feedback">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex h-14 items-center gap-3">
              <span className="size-8 rounded-full bg-border" />
              <span className="h-3 w-1/3 rounded bg-border" />
              <span className="ml-auto h-3 w-12 rounded bg-border" />
            </div>
          ))}
        </div>
      )}

      </div>
      <div className="space-y-5 min-w-0">
        {setupPrompt}
        {planDate && !isLoading && !isClosedDay && (
          <Link className="plan-jump" to="/planning" state={{ planDate }}>
            <img width="620" height="620" src="/art/studio/prep.webp" alt="" />
            <span>
              <strong>Plan for {formatDate(parseDateOnly(planDate))}</strong>
              <span>Prep list and stock orders</span>
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
        {activeForecast && !isLoading && !isAwaitingHistory && !isClosedDay && (
          <ImpactFactorsCard forecast={activeForecast} locationLabel={locationLabel} />
        )}
      </div>
      </div>
    </AppLayout>
  )
}
