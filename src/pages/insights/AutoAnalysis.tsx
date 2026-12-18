import { Sparkles, RefreshCw, Clock, Upload } from '@/components/ui/glyphs'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { resolveRefreshOutcome, INSIGHT_WINDOW_COPY } from '@/lib/insightRefresh'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/components/insights/chatModel'
import { InsightCard, InsightSkeleton } from '@/components/insights/InsightCard'
import { type useAskGuava } from '@/pages/insights/useAskGuava'

export function AutoAnalysis({ model }: { model: ReturnType<typeof useAskGuava> }) {
  const {
    insights, isLoading, isRefreshing, insightsFailureCopy, insightsError, insightsRetryKind,
    cacheStatus, insufficientNotice, insightNotice, creditsRemaining, hasData, lastUpdated,
    loadInsights, refreshInsights, unavailable,
  } = model
  return (
    <>
      {!unavailable && (
      <Card className="flex max-h-180 min-h-90 flex-col overflow-hidden 2xl:min-h-0 2xl:flex-1 2xl:max-h-none">
        <CardHeader className="shrink-0 pb-3">
          <div className="flex flex-col gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-guava-red-text" />
                Auto Analysis
              </CardTitle>
              <CardDescription>
                <span className="block">{INSIGHT_WINDOW_COPY}</span>Each manual refresh uses 10 Guava credits.
                {creditsRemaining != null ? ` ${creditsRemaining} credits remaining.` : ''}
              </CardDescription>
            </div>
            {(hasData || isLoading || insightsError || cacheStatus === 'insufficient_data') && (
              <div className="flex flex-wrap items-center gap-2">
                {lastUpdated && (
                  <div className="flex items-center gap-1.5 text-muted text-xs">
                    <Clock className="w-3 h-3" />
                    <span>Updated {timeAgo(lastUpdated)}</span>
                  </div>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={refreshInsights}
                  disabled={isLoading || isRefreshing || (cacheStatus === 'insufficient_data')}
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin')} />
                  {isRefreshing ? 'Refreshing...' : 'Refresh (10 credits)'}
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto">
          <div role="status" aria-label="Analysis status" aria-live="polite" className={insightNotice ? 'mb-4 rounded-lg border border-border px-3.5 py-2.5 text-sm' : 'sr-only'}>
            {cacheStatus === 'insufficient_data' && hasData ? `${insufficientNotice || resolveRefreshOutcome({ cacheStatus }).body} ` : ''}{insightNotice}
          </div>
          {insightsError && insightsFailureCopy?.action.kind === 'link' && (
            <Link to={insightsFailureCopy.action.to}>{insightsFailureCopy.action.label}</Link>
          )}
          {!isLoading && insightsError && insightsFailureCopy?.action.kind !== 'link' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={insightsRetryKind === 'refresh' ? refreshInsights : loadInsights}
                disabled={isRefreshing || isLoading}
              >
                Retry
              </Button>
          )}

          {!isLoading && !hasData && !insightsError && (
            <div className="flex flex-col items-center justify-center min-h-65 text-center">
              <div className="w-12 h-12 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-muted" />
              </div>
              <h2 className="text-text text-base font-semibold mb-2">
                {resolveRefreshOutcome({ cacheStatus }).heading}
              </h2>
              <p className="text-muted text-sm mb-5 max-w-xs">
                {insufficientNotice || resolveRefreshOutcome({ cacheStatus }).body}
              </p>
              {cacheStatus === 'insufficient_data' && <Link to="/data-health">Upload Sales Data</Link>}
              {cacheStatus !== 'insufficient_data' && (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button type="button" onClick={refreshInsights} disabled={isRefreshing}>
                    <RefreshCw className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
                    {isRefreshing ? 'Generating...' : 'Generate (10 credits)'}
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/data-health">
                      <Upload className="w-4 h-4" />
                      Upload Sales Data
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          )}

          {(isLoading || hasData) && (
            <div>
              {isLoading
                ? Array.from({ length: 4 }).map((_, i) => <InsightSkeleton key={i} />)
                : insights.map((insight, i) => (
                    <InsightCard key={insight.id} insight={insight} index={i} />
                  ))}
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </>
  )
}
