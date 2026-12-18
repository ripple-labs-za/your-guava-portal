import { type AnalyticsFailure } from '@/lib/analyticsErrors'
import { openDaysCaption, formatDayKey, queriedWindowFrom, type QueriedWindow } from '@/lib/analyticsWindow'
import { useState, useEffect } from 'react'
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import { formatZARCompact } from '@/lib/money'
import type { RevenueAnalytics } from '@/types'
import { formatZAR, formatTrend, numberValue, CHART_INITIAL_WIDTH, CHART_HEIGHT, type PeriodId, type RevenueResponse, windowQuery, analyticsFailure, TabError, trendCaptionContent, EmptyAnalyticsPrompt } from '@/components/performance/report'
import { ChartDataTable } from '@/components/performance/ChartDataTable'
import { KpiCard } from '@/components/performance/KpiCard'

export function RevenueTab({ period, onWindow }: { period: PeriodId; onWindow: (window: QueriedWindow | null) => void }) {
  const [trendCaption, setTrendCaption] = useState<React.ReactNode>('')
  const [reloadKey, setReloadKey] = useState(0)
  const [data, setData] = useState<RevenueAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AnalyticsFailure | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api
      .get<RevenueResponse>(`/analytics/revenue?period=daily&${windowQuery(period)}`, { signal: controller.signal })
      .then(({ data: res }) => {
        if (controller.signal.aborted) return
        onWindow(queriedWindowFrom(res.meta))
        setTrendCaption(trendCaptionContent(res.meta))
        const summary = res.summary ?? res.meta?.summary
        setData({
          totalRevenue: summary?.totalRevenue ?? 0,
          avgDailyRevenue: summary?.avgDailyRevenue ?? 0,
          openDays: summary?.openDays,
          bestDay: summary?.bestDay ?? { date: '', revenue: 0 },
          worstDay: summary?.worstDay ?? { date: '', revenue: 0 },
          trend: summary?.trend ?? null,
          data: res.data || [],
        })
      })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(analyticsFailure(err, 'Failed to load revenue data')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [period, reloadKey, onWindow])

  if (error) return <TabError error={error} onRetry={() => setReloadKey((key) => key + 1)} />

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="metric-strip">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="px-4 py-4">
                <Skeleton className="h-3 w-20 mb-3" />
                <Skeleton className="h-7 w-28" />
              </CardContent>
            </Card>
          ))
        ) : data ? (
          <>
            <KpiCard label="Total Revenue" value={data.data.length ? formatZAR(data.totalRevenue) : '—'} />
            <KpiCard label="Avg Daily" value={data.data.length ? formatZAR(data.avgDailyRevenue) : '—'}
              sub={openDaysCaption(data.openDays)} />
            <KpiCard
              label="Best Day"
              value={data.data.length ? formatZAR(data.bestDay.revenue) : '—'}
              sub={data.bestDay.date ? formatDayKey(data.bestDay.date) : 'No data yet'}
            />
            <KpiCard
              label="Trend"
              value={data.trend === null ? <span role="img" aria-label="Trend unavailable">—</span> : formatTrend(data.trend)}
            />
          </>
        ) : null}
      </div>

      {!loading && data && trendCaption && (
        <div className="trend-period">Trend · {trendCaption}</div>
      )}

      {/* Area Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Daily Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-75 rounded-lg" />
          ) : data && data.data.length > 0 ? (
            <div
              style={{ width: '100%', height: CHART_HEIGHT }}
              role="img"
              aria-label={`Daily revenue chart, ${data.data.length} ${
                data.data.length === 1 ? 'day' : 'days'
              }, ${formatZAR(data.totalRevenue)} in total. The same figures follow in a table.`}
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                minHeight={0}
                initialDimension={{ width: CHART_INITIAL_WIDTH, height: CHART_HEIGHT }}
              >
                <AreaChart data={data.data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-chart)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-chart)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                    tickFormatter={(v: string) => formatDayKey(v)}
                    stroke="var(--color-border)"
                  />
                  <YAxis
                    tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                    tickFormatter={(v: number) => formatZARCompact(v)}
                    stroke="var(--color-border)"
                  />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-text)' }}
                    labelFormatter={(v: unknown) => formatDayKey(String(v || ''))}
                    formatter={(value: unknown) => [formatZAR(numberValue(value)), 'Revenue']}
                  />
                  <Area
                    // Recharts reveals series with an animated clip rect. On this
                    // page the clip stayed at width 0, leaving a fully-drawn path
                    // invisible behind it, so the chart read as "no data".
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-chart)"
                    strokeWidth={2}
                    // One or two days of data draws a line with nothing to join,
                    // so the only day the cafe has is invisible without a dot.
                    dot={data.data.length < 3}
                    fill="url(#revenueGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyAnalyticsPrompt message="No revenue data for this period" />
          )}
          {!loading && data && data.data.length > 0 && (
            <ChartDataTable
              caption="Daily revenue"
              columns={['Date', 'Revenue']}
              rows={data.data.map((point) => [formatDayKey(point.date), formatZAR(point.revenue)])}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// A chart conveys nothing to a screen reader, and neither the Revenue nor the
// Customers tab rendered its series as text anywhere. This is the same pattern
// the Items tab gets for free from its real table.
