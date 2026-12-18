import { Link } from 'react-router'
import { Zap, CloudLightning, CloudRain, CloudSun, Droplets, Sun, Wind, AlertTriangle } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Forecast } from '@/types'
import { classifyForecastFactors, formatPlan } from '@/components/forecasts/factorState'
import { forecastBasisSentence } from '@/components/forecasts/forecastBasis'
import { isLoadSheddingAvailable, isWeatherAvailable, loadSheddingUnavailableReason, signalFix, weatherUnavailableReason, weatherTempLabel } from '@/lib/forecastSignals'

export function ForecastStatusCard({
  title,
  message,
  action,
}: {
  title: string
  message: string
  action?: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center ">
          <AlertTriangle className="h-6 w-6 text-muted" />
        </div>
        <h2 className="mb-1 text-base font-semibold text-text">{title}</h2>
        <p className="max-w-md text-sm text-muted">{message}</p>
        {action && <div className="mt-5">{action}</div>}
      </CardContent>
    </Card>
  )
}

export function WeatherCard({ signals, locationLabel }: { signals: Forecast['signals']; locationLabel: string }) {
  const { weather } = signals
  const weatherAvailable = isWeatherAvailable(weather)
  const weatherFix = weatherAvailable ? null : signalFix(weatherUnavailableReason(weather))
  const loadSheddingAvailable = isLoadSheddingAvailable(signals)
  const condition = weatherAvailable ? weather.condition.toLowerCase() : ''
  const WeatherIcon = condition.includes('storm')
    ? CloudLightning
    : condition.includes('rain')
      ? CloudRain
      : condition.includes('cloud')
        ? CloudSun
        : Sun

  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1 basis-48">
            <div className="flex flex-wrap items-end gap-3">
              <div className="mb-1 flex h-12 w-12 shrink-0 items-center justify-center ">
                <WeatherIcon className="h-7 w-7 text-info" />
              </div>
              {weatherAvailable ? (
                <div className="min-w-0 flex-1 basis-32 break-words">
                  <span className="text-4xl font-bold text-text">{weatherTempLabel(weather)}</span>
                  <p className="text-muted text-sm">{weather.condition}</p>
                </div>
              ) : (
                <div className="min-w-0 flex-1 basis-32 break-words">
                  <p className="font-semibold text-text">Weather unavailable</p>
                  <p className="mt-1 max-w-xs text-xs text-muted">{weatherUnavailableReason(weather)}</p>
                  {/* Only when it is the owner's to fix. See signalFix. */}
                  {weatherFix && (
                    <Link
                      to={weatherFix.to}
                      className="mt-1 inline-block text-xs font-medium text-guava-red-text underline-offset-4 hover:underline"
                    >
                      {weatherFix.action}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
          {loadSheddingAvailable && signals.loadSheddingStage > 0 ? (
            <div className="bg-guava-yellow/10 border border-guava-yellow/20 rounded-lg px-2.5 py-2 text-center">
              <Zap className="w-4 h-4 text-guava-yellow mx-auto mb-0.5" />
              <p className="text-guava-yellow text-xs font-bold">Stage {signals.loadSheddingStage}</p>
            </div>
          ) : !loadSheddingAvailable ? (
            <div className="max-w-36 rounded-lg border border-border bg-surface/60 px-2.5 py-2 text-center">
              <Zap className="mx-auto mb-0.5 h-4 w-4 text-muted" />
              <p className="text-xs font-medium text-muted">Load shedding unavailable</p>
              {/* Was a `title` on a plain div: invisible to touch, which is
                  where a cafe owner reads this, and to screen readers. */}
              <p className="mt-0.5 text-xs leading-tight text-muted">
                {loadSheddingUnavailableReason(signals)}
              </p>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-border">
          {weatherAvailable && typeof weather.humidity === 'number' && Number.isFinite(weather.humidity) && (
            <div className="flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-info" />
              <span className="text-muted text-xs">{weather.humidity}% humidity</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-muted" />
            <span className="text-muted text-xs">{locationLabel}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ImpactFactorsCard({ forecast }: { forecast: Forecast }) {
  const compactImpact = (adjustmentPct?: number | null, effect?: string) => {
    if (typeof adjustmentPct === 'number') {
      const rounded = Number(adjustmentPct.toFixed(1))
      return `${rounded > 0 ? '+' : ''}${rounded}%`
    }
    return effect && effect !== 'no effect' ? 'varies' : 'active'
  }
  const displayFactors = classifyForecastFactors(forecast).map((factor) => {
    const active = factor.state === 'active'
    const rawPct = Math.abs(factor.adjustmentPct ?? 0)
    return {
      key: factor.key,
      label: factor.label,
      pct: active ? Math.min(100, rawPct) : 0,
      impact:
        factor.state === 'locked'
          ? formatPlan(factor.requiredPlan)
          : factor.state === 'off'
            ? 'Off'
            : factor.state === 'unavailable'
              ? 'n/a'
              : active
                ? compactImpact(factor.adjustmentPct, factor.effect)
                : '0%',
      detail: factor.detail,
      active,
      locked: factor.state === 'locked',
      off: factor.state === 'off',
    }
  })
  const activeCount = displayFactors.filter((factor) => factor.active).length
  const basis = forecastBasisSentence(forecast)

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">Sales Impact Factors</CardTitle>
          <span className="text-muted text-xs">{activeCount} active</span>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {/* Six grey zeros and three upsell badges is what an entry-plan cafe
            sees here, and it reads as a broken forecast. The truthful statement
            — what the number is actually made of — was never made anywhere in
            the product, though the engine has always sent it. */}
        {activeCount === 0 && basis && (
          <p className="mb-4 rounded-lg border border-border bg-sheet px-3 py-2 text-xs leading-relaxed text-muted">
            <span className="text-text">Nothing adjusted this forecast today.</span> {basis}
          </p>
        )}
        {displayFactors.length === 0 ? (
          <p className="py-5 text-center text-xs text-muted">
            Factor detail is unavailable for this forecast.
          </p>
        ) : (

          <div className="divide-y divide-border">
            {displayFactors.map(f => (
              <div key={f.key} className="flex justify-between items-center gap-4 py-3 text-sm">
                <div>
                  <span className="font-medium">{f.label}</span>
                  {f.detail && f.detail !== f.impact && <p className="text-xs text-muted mt-1">{f.detail}</p>}
                </div>
                <span className={f.active ? 'text-brand font-semibold' : 'text-muted'}>{f.impact}</span>
              </div>
            ))}
          </div>
        )}
        <Link className="mt-3 inline-block text-brand text-sm font-medium" to="/planning/factors">View factors</Link>
      </CardContent>
    </Card>
  )
}
