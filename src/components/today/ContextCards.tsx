import { Link } from 'react-router'
import { Zap, CloudLightning, CloudRain, CloudSun, Sun, AlertTriangle } from '@/components/ui/glyphs'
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

function LocalConditions({ signals, locationLabel }: { signals: Forecast['signals']; locationLabel: string }) {
  const weather = signals.weather
  const stage = isLoadSheddingAvailable(signals) ? signals.loadSheddingStage : null
  if (!isWeatherAvailable(weather) && !stage) return null
  const condition = weather?.condition?.toLowerCase() || ''
  const Icon = condition.includes('storm') ? CloudLightning : condition.includes('rain') ? CloudRain
    : condition.includes('cloud') ? CloudSun : Sun
  return (
    <div className="border-t border-border py-3 space-y-2 text-sm">
      {isWeatherAvailable(weather) && (
        <div className="flex items-center gap-3">
          <Icon className="size-6 shrink-0 text-muted" />
          <div>
            <span className="font-semibold">{weatherTempLabel(weather)}</span> <span>{weather.condition}</span>
            {Number.isFinite(weather.humidity) && <span className="ml-2 text-muted">{weather.humidity}% humidity</span>}
            <p className="text-xs text-muted">{locationLabel}</p>
          </div>
        </div>
      )}
      {!!stage && stage > 0 && <p className="flex items-center gap-2"><Zap className="size-4" /> Stage {stage}</p>}
    </div>
  )
}

export function ImpactFactorsCard({ forecast, locationLabel }: { forecast: Forecast; locationLabel: string }) {
  const { signals } = forecast
  const weatherReason = !isWeatherAvailable(signals.weather) ? weatherUnavailableReason(signals.weather) : null
  const weatherFix = weatherReason && signalFix(weatherReason)
  const powerReason = !isLoadSheddingAvailable(signals) ? loadSheddingUnavailableReason(signals) : null
  const factors = classifyForecastFactors(forecast)
  const active = factors.filter(f => f.state === 'active')
  const other = factors.filter(f => f.state !== 'active')
  const basis = forecastBasisSentence(forecast)
  const compactImpact = (adjustmentPct?: number | null, effect?: string) => {
    if (typeof adjustmentPct === 'number') {
      const rounded = Number(adjustmentPct.toFixed(1))
      return `${rounded > 0 ? '+' : ''}${rounded}%`
    }
    return effect && effect !== 'no effect' ? 'varies' : 'active'
  }
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">What changed the forecast</CardTitle></CardHeader>
      <CardContent className="pt-0 pb-3">
        {active.length === 0 && (
          <p className="py-3 text-sm text-muted">
            {factors.length ? 'Nothing adjusted this forecast today.' : 'Factor detail is unavailable for this forecast.'} {basis}
          </p>
        )}
        {active.map(f => (
          <div key={f.key} className="flex justify-between items-center gap-4 py-3 text-sm">
            <div>
              <span className="font-medium">{f.label}</span>
              {f.detail && f.detail !== compactImpact(f.adjustmentPct, f.effect) && <p className="text-xs text-muted mt-1">{f.detail}</p>}
            </div>
            <span className="text-brand font-semibold">{compactImpact(f.adjustmentPct, f.effect)}</span>
          </div>
        ))}
        <LocalConditions signals={signals} locationLabel={locationLabel} />
        {weatherFix && (
          <Link className="inline-flex items-center min-h-11 text-brand text-sm" to={weatherFix.to}>{weatherFix.action}</Link>
        )}
        <div className="border-t border-border flex items-start justify-between gap-3 text-sm">
          {(other.length > 0 || weatherReason || powerReason) && (
            <details className="min-w-0 text-muted">
              <summary className="py-3 cursor-pointer">{weatherReason || powerReason ? 'Unavailable & inactive' : 'Other factors'}</summary>
              <div className="space-y-3 pb-2 text-xs">
                {weatherReason && <div><p className="text-text">Weather unavailable</p><p>{weatherReason}</p></div>}
                {powerReason && <div><p className="text-text">Load shedding unavailable</p><p>{powerReason}</p></div>}
                {other.filter(f => !(f.state === 'unavailable' && (
                  (weatherReason && f.key === 'weather') || (powerReason && f.key === 'loadShedding')
                ))).map(f => (
                  <div key={f.key}>
                    <p className="text-text">{f.label}</p>
                    <p>{f.detail || (f.state === 'locked' ? 'Unlock on ' + formatPlan(f.requiredPlan) : 'No adjustment')}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
          <Link className="inline-flex items-center shrink-0 min-h-11 text-brand font-medium" to="/planning/factors">View factors</Link>
        </div>
      </CardContent>
    </Card>
  )
}
