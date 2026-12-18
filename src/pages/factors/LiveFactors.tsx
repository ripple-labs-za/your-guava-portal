import { weatherTempLabel } from '@/lib/forecastSignals'
import { ClosedDayNotice } from '@/components/forecasts/ClosedDayNotice'
import { Link } from 'react-router'
import { factorUnavailableLabel } from '@/components/forecasts/factorState'
import { Badge } from '@/components/ui/badge'
import { formatZAR } from '@/lib/money'
import { forecastDateKey } from '@/lib/date'
import { isWeatherAvailable, weatherUnavailableReason } from '@/lib/forecastSignals'
import { type useFactorRules } from '@/pages/factors/useFactorRules'
import { fmtDate } from '@/pages/factors/factorLabels'
import { dayAvailability } from '@/pages/factors/factorAvailability'

export function LiveFactors({ model }: { model: ReturnType<typeof useFactorRules> }) {
  const { forecasts, weatherFix, factorCounts } = model
  return (
    <>
      <div className="space-y-5">
        {weatherFix && (
          <p className="text-sm text-muted">
            Weather is not being applied to these days.{' '}
            <Link
              to={weatherFix.to}
              className="font-medium text-guava-red-text underline-offset-4 hover:underline"
            >
              {weatherFix.action}
            </Link>
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-lg border border-border bg-sheet p-4">
            <p className="text-sm font-semibold text-text">Active factor mix</p>
            <div className="mt-3 space-y-2">
              {factorCounts.length === 0 ? (
                <p className="text-sm text-muted">No active factors in the next 7 days.</p>
              ) : (
                factorCounts.map((factor) => (
                  <div key={factor.label} className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-text">{factor.label}</p>
                      <p className="text-xs text-muted">{factor.effect || 'active'}</p>
                    </div>
                    <Badge>{factor.count} days</Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Focusable: nothing inside is, so the columns past the
              viewport were unreachable without a mouse. */}
          {/* W-12: one row per day that stacks at phone width (as Planning's day cards do) and lines up in
              columns from md, so nothing is clipped and no sideways scroll is needed. */}
          <div className="rounded-lg border border-border">
            <div aria-hidden="true" className="hidden grid-cols-[8rem_9rem_minmax(0,1fr)_minmax(0,1fr)] gap-3 bg-sheet px-3 py-2 text-left text-sm text-muted md:grid">
              <span>Day</span>
              <span>Forecast</span>
              <span>Signals</span>
              <span>Active factors</span>
            </div>
            <ul aria-label="Live factors by day" className="divide-y divide-border text-sm">
              {forecasts.map((forecast) => {
                const active = (forecast.factors || []).filter((factor) => factor.active)
                const availability = dayAvailability(forecast)
                const contradicted =
                  availability === 'closed' && forecast.availability?.contradictsHistory
                return (
                  <li key={forecast._id} className="min-w-0 break-words px-3 py-3">
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-[8rem_9rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-3">
                      {/* The cafe-local calendar key, as every other forecast surface uses. */}
                      <p className="font-medium text-text">{fmtDate(forecastDateKey(forecast))}</p>
                      {/* R0 is only ever a real answer for a closed day. A day still building history has no figure. */}
                      <div className="text-muted">
                        <span className="mr-2 text-xs text-muted md:hidden">Forecast</span>
                        {availability === 'awaiting_history' ? (
                          <Badge variant="outline">Building history</Badge>
                        ) : availability === 'closed' ? (
                          <Badge variant="secondary">Closed</Badge>
                        ) : (
                          formatZAR(Number(forecast.totalPredictedRevenue || 0))
                        )}
                      </div>
                      <div className="min-w-0 text-muted">
                        <span className="mr-2 text-xs text-muted md:hidden">Signals</span>
                        {isWeatherAvailable(forecast.signals.weather)
                          ? `${weatherTempLabel(forecast.signals.weather)} - ${forecast.signals.weather.condition}`
                          : (
                            // W-13: the shared classifier's words, as on Today and Planning; the engine's reason stays for screen readers.
                            <>
                              <span>{`Weather: ${factorUnavailableLabel(weatherUnavailableReason(forecast.signals.weather)) ?? 'Not available'}`}</span>
                              <span className="sr-only">: {weatherUnavailableReason(forecast.signals.weather)}</span>
                            </>
                          )}
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-xs text-muted md:hidden">Active factors</span>
                        <div className="flex flex-wrap gap-1.5">
                          {active.length === 0 ? (
                            <span className="text-xs text-muted">None</span>
                          ) : (
                            active.map((factor) => (
                              <Badge key={`${forecast._id}-${factor.key}`} variant="secondary">
                                {factor.label} {factor.effect && factor.effect !== 'no effect' ? factor.effect : ''}
                              </Badge>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                    {/* Full width under the day, so a long reason wraps instead of being cut mid-word. */}
                    {contradicted && (
                      <div className="mt-2">
                        <ClosedDayNotice availability={forecast.availability} compact />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </>
  )
}
