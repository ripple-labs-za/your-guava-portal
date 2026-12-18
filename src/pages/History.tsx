import { Link } from 'react-router'
import { AlertCircle, ArrowDownRight, ArrowUpRight, CalendarDays, CloudRain, RefreshCw } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { ModelLearningPanel } from '@/components/forecasts/ModelLearningPanel'
import { WeeklyAccuracy } from '@/components/forecasts/WeeklyAccuracy'
import { HistoryStatPanel as StatPanel } from '@/components/forecasts/HistoryStatPanel'
import { Button } from '@/components/ui/button'
import { HISTORY_SPEND_PERMISSION } from '@/lib/historyBackfill'
import { cn } from '@/lib/utils'
import { formatAccuracyPercent as formatPercent, historyAccuracyDetail, notCountedReasonText } from '@/lib/historyAccuracy'
import { useHistoryReport } from '@/pages/history/useHistoryReport'
import { HistoryControls } from '@/pages/history/HistoryControls'
import { formatCurrency, formatDate, weatherLabel, factorLabels, LoadingState } from '@/pages/history/historyLabels'
import { HistoryPagination } from '@/pages/history/HistoryPagination'

export default function History() {
  const model = useHistoryReport()
  const {
    canSpendCredits, setPage, history, meta, loading, error, setRefreshNonce, buildingHistory,
    backfillError, backfillNote, learningConfig, buildNextHistoryBatch, batch, varianceTone,
    pageInfo, rowStart, rowEnd, showPagination,
  } = model

  return (
    <AppLayout title="History">
      <div className="space-y-6">
        <HistoryControls model={model} />

        {loading && <LoadingState />}

        {!loading && error && (
          <div role="alert" className="rounded-lg border border-guava-red/30 bg-guava-red/10 p-4 text-guava-red-text">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setRefreshNonce((value) => value + 1)}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        )}


        {!loading && !error && history.length > 0 && meta && (
          <>
            <div className="accuracy-summary">
              {meta.liveAccuracy || meta.backtestAccuracy ? (
                <>
                  {/* Lead with the average of each day's accuracy, not the
                      accuracy of the summed totals. Over a month a day forecast
                      20% high and a day 20% low cancel out to a near-perfect
                      aggregate, which reads as ~98% while typical days are far
                      further off. The daily average is what an operator
                      actually experiences when ordering stock. */}
                  <StatPanel
                    label="Live revenue match"
                    score={meta.liveAccuracy?.avgDailyRevenueAccuracy}
                    value={formatPercent(meta.liveAccuracy?.avgDailyRevenueAccuracy)}
                    detail={historyAccuracyDetail(meta.liveAccuracy, 'live')}
                  />
                  <StatPanel
                    label="Backtest revenue match"
                    score={meta.backtestAccuracy?.avgDailyRevenueAccuracy}
                    value={formatPercent(meta.backtestAccuracy?.avgDailyRevenueAccuracy)}
                    detail={historyAccuracyDetail(meta.backtestAccuracy, 'backtest')}
                  />
                </>
              ) : (
                <StatPanel
                  label="Combined revenue match"
                  score={meta.avgDailyRevenueAccuracy ?? meta.avgRevenueAccuracy}
                  value={formatPercent(meta.avgDailyRevenueAccuracy ?? meta.avgRevenueAccuracy)}
                  detail={`Typical day · ${formatPercent(meta.overallRevenueAccuracy ?? meta.avgRevenueAccuracy)} on period totals`}
                />
              )}
              <div className="accuracy-totals">
                <StatPanel label="Combined predicted" value={formatCurrency(meta.totalPredictedRevenue)} />
                <StatPanel label="Combined actual" value={formatCurrency(meta.totalActualRevenue)} />
                <StatPanel
                  label="Combined variance"
                  value={`${formatCurrency(meta.variance)} (${formatPercent(meta.variancePct, true)})`}
                  tone={varianceTone}
                />
              </div>
            </div>

            {meta.backtestAccuracy?.note && <p className="text-xs text-muted">{meta.backtestAccuracy.note}</p>}
            {/* #117: one accuracy, Planning's, by week. The panels above compare rand totals and are named for that. */}
            <WeeklyAccuracy />
            {learningConfig && (
              <ModelLearningPanel
                sources={history}
                entitlements={learningConfig.entitlements}
                settings={learningConfig.settings}
                unavailable={learningConfig.failed}
              />
            )}

            <div className="daily-history overflow-hidden rounded-lg border border-border bg-surface">
              <div className="flex flex-col gap-3 border-b border-border px-4 py-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-text">Daily prediction history</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Showing {rowStart.toLocaleString('en-ZA')}-{rowEnd.toLocaleString('en-ZA')} of {pageInfo.total.toLocaleString('en-ZA')} completed trading days
                  </p>
                </div>
                {showPagination && (
                  <HistoryPagination
                    page={pageInfo.page}
                    pages={pageInfo.pages}
                    onPrevious={() => setPage(Math.max(1, pageInfo.page - 1))}
                    onNext={() => setPage(Math.min(pageInfo.pages, pageInfo.page + 1))}
                  />
                )}
              </div>
              <div className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green focus-visible:ring-inset"
                role="region" aria-label="Daily prediction history" tabIndex={0}>
                <table className="history-grid w-full text-sm">
                  <thead className="border-b border-border bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Weather</th>
                      <th className="px-4 py-3 font-semibold">Factors</th>
                      <th className="px-4 py-3 text-right font-semibold">Predicted</th>
                      <th className="px-4 py-3 text-right font-semibold">Actual</th>
                      <th className="px-4 py-3 text-right font-semibold">Variance</th>
                      <th className="px-4 py-3 text-right font-semibold">Revenue match</th>
                      <th className="px-4 py-3 text-right font-semibold">Txns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((row) => {
                      const labels = factorLabels(row)
                      const positiveVariance = row.variance >= 0
                      const VarianceIcon = positiveVariance ? ArrowUpRight : ArrowDownRight

                      return (
                        <tr key={`${row.forecastId}-${row.date}`} className="hover:bg-surface-2">
                          <th scope="row" className="whitespace-nowrap px-4 py-3 text-left font-medium text-text">
                            <div>{formatDate(row.dateKey || row.date)}</div>
                            {row.origin === 'backfill' && (
                              <span className="mt-1 inline-flex rounded-full border border-guava-yellow/30 bg-guava-yellow/10 px-2 py-0.5 text-xs font-normal text-guava-yellow">
                                Retrospective backtest
                              </span>
                            )}
                          </th>
                          <td className="min-w-52 px-4 py-3 text-muted">
                            <div className="flex items-center gap-2">
                              <CloudRain className="h-4 w-4 shrink-0 text-muted" />
                              <span>{weatherLabel(row)}</span>
                            </div>
                          </td>
                          <td className="min-w-72 px-4 py-3">
                            {labels.length === 0 ? (
                              <span className="text-muted">None</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {labels.slice(0, 4).map((label) => (
                                  <span
                                    key={label}
                                    className="rounded-full border border-border bg-surface-2 px-2 py-1 text-xs text-muted"
                                  >
                                    {label}
                                  </span>
                                ))}
                                {labels.length > 4 && (
                                  <span className="rounded-full border border-border bg-surface-2 px-2 py-1 text-xs text-muted">
                                    +{labels.length - 4}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                            {formatCurrency(row.predictedRevenue)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-text">
                            {formatCurrency(row.actualRevenue)}
                          </td>
                          <td
                            className={cn(
                              'whitespace-nowrap px-4 py-3 text-right font-medium',
                              positiveVariance ? 'text-guava-green' : 'text-guava-red-text'
                            )}
                          >
                            <span className="inline-flex items-center justify-end gap-1">
                              <VarianceIcon className="h-4 w-4" />
                              {formatCurrency(row.variance)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                            {formatPercent(row.revenueAccuracy)}
                            {row.itemAccuracy != null && (
                              <div className="mt-1 text-xs">Per item: {formatPercent(row.itemAccuracy)}</div>
                            )}
                            {row.countsTowardAccuracy === false && (
                              <div className="mt-1 max-w-52 whitespace-normal">
                                <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">Not counted</span>
                                <p className="mt-1 text-xs">{notCountedReasonText(row.notCountedReason)}</p>
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                            {row.transactionCount}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {showPagination && (
                <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-muted">
                  <span>
                    Page {pageInfo.page.toLocaleString('en-ZA')} of {pageInfo.pages.toLocaleString('en-ZA')}
                  </span>
                  <HistoryPagination
                    page={pageInfo.page}
                    pages={pageInfo.pages}
                    onPrevious={() => setPage(Math.max(1, pageInfo.page - 1))}
                    onNext={() => setPage(Math.min(pageInfo.pages, pageInfo.page + 1))}
                  />
                </div>
              )}
            </div>
          </>
        )}

        {!loading && backfillError && (
          <div className="rounded-lg border border-guava-red/30 bg-guava-red/10 p-4 text-sm text-guava-red-text" role="alert">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{backfillError.billingLink
                ? <Link className="underline" to="/settings?section=billing">{backfillError.message}</Link>
                : backfillError.message}</p>
            </div>
          </div>
        )}

        {!loading && !backfillError && backfillNote && (
          <div className="rounded-lg border border-guava-green/25 bg-guava-green/10 p-4 text-sm text-guava-green" role="status">
            {backfillNote}
          </div>
        )}

        {!loading && !error && meta?.pendingDays ? (
          <div className="rounded-2xl bg-surface p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold text-text">
                  {history.length === 0
                    ? `Check the model against your last ${meta.totalTradingDays} trading ${meta.totalTradingDays === 1 ? 'day' : 'days'}`
                    : 'More historical estimates are available'}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Showing {meta.totalRows} of {meta.totalTradingDays} completed trading
                  {' '}{meta.totalTradingDays === 1 ? 'day' : 'days'}.
                  Backtests estimate past days separately from live forecasts.
                </p>
                <p id="history-backfill-cost" className="mt-1 text-sm text-muted">
                  {batch.costDescription} Allow up to a minute.
                </p>
                {!canSpendCredits && <p id="history-backfill-permission" className="mt-1 text-sm text-muted">{HISTORY_SPEND_PERMISSION}</p>}
              </div>
              <Button variant="outline" size="sm" disabled={buildingHistory || !canSpendCredits} onClick={buildNextHistoryBatch}
                aria-describedby={`history-backfill-cost${canSpendCredits ? '' : ' history-backfill-permission'}`}>
                <RefreshCw className="h-4 w-4" />
                {buildingHistory
                  ? 'Building…'
                  : `Build next ${batch.days}`}
              </Button>
            </div>
          </div>
        ) : null}

        {!loading && !error && history.length === 0 && !meta?.pendingDays && (
          <div className="rounded-lg border border-border bg-surface p-8 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-3 font-medium text-text">No completed trading days found</p>
            <p className="mt-1 text-sm text-muted">Upload approved transaction data to start building history.</p>
            <Button asChild className="mt-4" size="sm">
              <Link to="/data-health">Open Data Health</Link>
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
