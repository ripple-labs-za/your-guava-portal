import { AlertCircle } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { ModelLearningPanel } from '@/components/forecasts/ModelLearningPanel'
import { HowForecastWorks } from '@/components/forecasts/HowForecastWorks'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useFactorRules } from '@/pages/factors/useFactorRules'
import { LiveFactors } from '@/pages/factors/LiveFactors'
import { RuleEditor } from '@/pages/factors/RuleEditor'
import { FactorEvents } from '@/pages/factors/FactorEvents'
import { FACTOR_TABS, fmtPct } from '@/pages/factors/factorLabels'
import { NoticeBanner } from '@/pages/factors/FactorFields'
import { FactorsAwaitingHistory } from '@/pages/factors/factorAvailability'

export default function Factors() {
  const model = useFactorRules()
  const {
    tab, setTab, onTabKeyDown, settings, entitlements, factorsLoadFailed, eventEffectSummary,
    forecasts, loading, weekRequestFailed, notice, setNotice, supportingDataWarning,
    clearNoticeTimer, load, forecastDays, awaitingDays, awaitingHistory, awaitingReason,
    factorCounts, nextEvent, activeEventDays, lockedCount, unlockedCount, planLabel,
  } = model

  return (
    <AppLayout title="Factors">
      <div className="space-y-5">
        <NoticeBanner notice={notice} onDismiss={() => { clearNoticeTimer(); setNotice(null) }} />
        {factorsLoadFailed && (
          <div
            className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <p className="text-sm text-danger">Forecast factors could not be loaded. The figures below are unavailable.</p>
            <Button type="button" variant="outline" size="sm" onClick={load}>Try again</Button>
          </div>
        )}
        {supportingDataWarning && (
          <div
            className="flex items-start gap-2 rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3.5 py-2.5 text-sm text-guava-yellow"
            role="status"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{supportingDataWarning}</span>
          </div>
        )}

        {!loading && awaitingHistory ? (
          <FactorsAwaitingHistory reason={awaitingReason} />
        ) : (
          <div className="metric-strip">
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted">Active this week</p>
                {/* Distinct factors, not factor-days. Weather, payday and
                    holiday active on five days each read "15" against a system
                    that has six factor types in total — and contradicted the
                    "Active factor mix" panel directly beneath it, which lists
                    each factor once with an "N days" badge. */}
                <p className="mt-1 text-2xl font-bold text-text">{factorsLoadFailed ? '—' : factorCounts.length}</p>
                {/* Say what the count is drawn from when part of the week has
                    no forecast, so it does not read as a whole-week figure. */}
                {awaitingDays.length > 0 && (
                  <p className="mt-1 text-xs text-muted">
                    {forecastDays.length} of {forecasts.length} days forecast
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted">Event days</p>
                <p className="mt-1 text-2xl font-bold text-text">{factorsLoadFailed ? '—' : activeEventDays}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted">Avg event lift</p>
                <p className="mt-1 text-2xl font-bold text-text">{fmtPct(eventEffectSummary?.avgRevenueImpactPct)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted">Next event</p>
                <p className="mt-1 text-base leading-snug font-semibold text-text [overflow-wrap:anywhere] sm:text-lg">{nextEvent ? nextEvent.name : '-'}</p>
              </CardContent>
            </Card>
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>Forecast Factors</CardTitle>
                <CardDescription>{tab === 'rules' ? 'Choose how each factor affects your forecast.' : tab === 'events' ? 'Adjust for a busy or quiet day near your café.' : 'See what affects each day this week.'}</CardDescription>
              </div>
              {/* Selection was conveyed by button colour alone. The tabs keyboard
                  pattern (FB-021): one tab in the Tab order, arrows, Home and End
                  move between them and select as they go. */}
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Factor views" onKeyDown={onTabKeyDown}>
                {FACTOR_TABS.map(({ key, label, Icon }) => (
                  <Button
                    key={key}
                    id={`factor-tab-${key}`}
                    role="tab"
                    aria-selected={tab === key}
                    tabIndex={tab === key ? 0 : -1}
                    variant={tab === key ? 'success' : 'outline'}
                    size="sm"
                    onClick={() => setTab(key)}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="loading-feedback py-8 text-sm text-muted" role="status" aria-live="polite">
                Loading factors...
              </div>
            ) : tab === 'rules' && !settings ? (
              /* The tab body used to be a chained ternary whose final branch
                 was the Events UI, so when /forecasts/factors failed and
                 `settings` was null, clicking Rules rendered "Add Event" under
                 a highlighted Rules tab. The only sign anything had failed was
                 a toast that had already gone. */
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-text">Factor rules could not be loaded</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                  Your saved rules are still on the server. Nothing has been changed or reset.
                </p>
                <Button className="mt-4" type="button" variant="outline" size="sm" onClick={load}>
                  Try again
                </Button>
              </div>
            ) : tab === 'live' && awaitingHistory ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-text">No factors are active yet</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                  Nothing can be applied until the first days can be forecast. Once matching sales
                  history is on record, each day appears here with the factors behind it.
                </p>
              </div>
            ) : tab === 'live' ? (
              <LiveFactors model={model} />
            ) : tab === 'rules' && settings ? (
              <RuleEditor model={model} />
            ) : (
              <FactorEvents model={model} />
            )}
          </CardContent>
        </Card>

        <HowForecastWorks className="mb-4" />
        {entitlements && (
          <details className="rounded-2xl bg-surface px-5">
            <summary className="py-4 cursor-pointer text-sm font-medium">
              <span>{planLabel}</span> · <span>{unlockedCount} factors unlocked</span>
            </summary>
            <p className="text-sm text-muted pb-3">Only unlocked factors affect your forecast.</p>
            {lockedCount > 0 && (
              <div className="pb-3 divide-y divide-border">
                {entitlements.factors.filter(f => !f.unlocked).map(f => (
                  <p key={f.key} className="flex justify-between py-2 text-sm">
                    {f.label}: {f.requiredPlan}
                  </p>
                ))}
              </div>
            )}
          </details>
        )}

        {!loading && (
          <ModelLearningPanel
            sources={forecasts}
            entitlements={entitlements}
            settings={settings}
            // An empty `sources` is what a failed /forecasts/week looks like
            // here, and the panel then stated "Waiting for history" as fact —
            // directly under this page's own banner saying the opposite.
            unavailable={weekRequestFailed}
          />
        )}
      </div>
    </AppLayout>
  )
}
