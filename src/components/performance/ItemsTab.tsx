import { ProductArt } from '@/components/ui/ProductArt'
import { MOVERS_CAPTION, moverThresholdNote, belowFloorNote, ItemTrend, type MoverItem, type NewItem, type MoverFloor } from '@/lib/analyticsMovers'
import { type AnalyticsFailure } from '@/lib/analyticsErrors'
import { queriedWindowFrom, type RangeMeta, type QueriedWindow } from '@/lib/analyticsWindow'
import { useState, useEffect, useMemo } from 'react'
import { BarChart, Bar, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import type { ItemPerformance } from '@/types'
import { formatZAR, formatTrend, formatCount, numberValue, CHART_TOOLTIP_STYLE, BAR_HOVER_CURSOR, BAR_ACTIVE_STYLE, CHART_INITIAL_WIDTH, CHART_HEIGHT, type PeriodId, windowQuery, analyticsFailure, TabError, EmptyAnalyticsPrompt } from '@/components/performance/report'

export function ItemsTab({ period, onWindow }: { period: PeriodId; onWindow: (window: QueriedWindow | null) => void }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [items, setItems] = useState<ItemPerformance[]>([])
  const [risingItems, setRisingItems] = useState<MoverItem[]>([])
  const [decliningItems, setDecliningItems] = useState<MoverItem[]>([])
  const [newItems, setNewItems] = useState<NewItem[]>([])
  const [moverFloor, setMoverFloor] = useState<MoverFloor | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AnalyticsFailure | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api
      .get<{ items: ItemPerformance[]; meta?: RangeMeta & { risingItems?: MoverItem[]; decliningItems?: MoverItem[]; newItems?: NewItem[]; moverFloor?: MoverFloor } }>(
        `/analytics/items?${windowQuery(period)}`,
        { signal: controller.signal }
      )
      .then(({ data }) => {
        if (controller.signal.aborted) return
        onWindow(queriedWindowFrom(data.meta))
        setItems(data.items || [])
        setRisingItems(data.meta?.risingItems || [])
        setDecliningItems(data.meta?.decliningItems || [])
        setNewItems(data.meta?.newItems || [])
        setMoverFloor(data.meta?.moverFloor ?? null)
      })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(analyticsFailure(err, 'Failed to load item data')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [period, reloadKey, onWindow])

  const [rank, setRank] = useState<'totalQty' | 'totalRevenue'>('totalQty')
  const byUnits = useMemo(() => [...items].sort((a, b) => b.totalQty - a.totalQty), [items])
  const sorted = useMemo(() => rank === 'totalQty' ? byUnits
    : [...byUnits].sort((a, b) => b.totalRevenue - a.totalRevenue), [byUnits, rank])
  const top10 = byUnits.slice(0, 10)

  const rising = risingItems.slice(0, 5)
  const declining = decliningItems.slice(0, 5)
  const hasMovers = items.length > 0 || rising.length > 0 || declining.length > 0 || newItems.length > 0
  const moversThresholdNote = moverThresholdNote(moverFloor)

  const risingNames = new Set(rising.map((i) => i.name))
  const decliningNames = new Set(declining.map((i) => i.name))

  if (error) return <TabError error={error} onRetry={() => setReloadKey((key) => key + 1)} />

  return (
    <div className="item-grid">
      {/* Table */}
      <Card>
        <CardHeader className="pb-2">
          <div className="item-rank">
            <CardTitle>Item Performance</CardTitle>
            {items.length > 1 && (
              <div role="group" aria-label="Rank items by" className="guava-range">
                <button type="button" aria-pressed={rank === 'totalQty'} onClick={() => setRank('totalQty')}>Units</button>
                <button type="button" aria-pressed={rank === 'totalRevenue'} onClick={() => setRank('totalRevenue')}>Revenue</button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : sorted.length > 0 ? (
            <div className="item-report" data-rank={rank} role="region" aria-label="Item Performance" tabIndex={0}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 pr-4 text-muted font-medium">Item</th>
                    <th aria-sort={rank === 'totalQty' ? 'descending' : undefined} className="text-right py-2 px-4 text-muted font-medium">Sold</th>
                    <th aria-sort={rank === 'totalRevenue' ? 'descending' : undefined} className="text-right py-2 px-4 text-muted font-medium">Revenue</th>
                    <th className="text-right py-2 px-4 text-muted font-medium">Avg per open day</th>
                    {/* Sold, Revenue and Avg/Day follow the range above; the
                        trend does not. Two windows in one row, one heading. */}
                    <th className="text-right py-2 pl-4 text-muted font-medium">Trend (7d vs prior 7d)</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((item) => {
                    const isRising = risingNames.has(item.name)
                    const isDeclining = decliningNames.has(item.name)
                    return (
                      <tr
                        key={item.name}
                        className={cn(
                          'border-b border-border last:border-0',
                          isRising && 'rising-item',
                          isDeclining && 'declining-item'
                        )}
                      >
                        <td className="py-2.5 pr-4 text-text">
                          <div className="flex items-center gap-2">
                            <ProductArt name={item.name} size={36} />
                            <span className="min-w-0 break-words font-medium">{item.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right text-text tabular-nums">{item.totalQty}</td>
                        <td className="py-2.5 px-4 text-right text-text tabular-nums">{formatZAR(item.totalRevenue)}</td>
                        <td className="py-2.5 px-4 text-right text-muted tabular-nums">{item.avgPerDay.toFixed(1)}</td>
                        <td className="py-2.5 pl-4 text-right">
                          <ItemTrend trend={item.trend} isNew={item.isNew} />
                        </td>

                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyAnalyticsPrompt message="No item data available" />
          )}
        </CardContent>
      </Card>
      <div className="space-y-5 min-w-0">
      {/* Movers Card */}
      {!loading && hasMovers && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm">Movers</CardTitle>
              <Badge variant="secondary" className="text-xs">Fixed 7-day window</Badge>
            </div>
            <details className="text-muted text-xs mt-0.5"><summary className="py-2 cursor-pointer">How the comparison works</summary><p>
              {MOVERS_CAPTION}
            </p></details>
          </CardHeader>
          <CardContent>
            {moversThresholdNote && <p className="text-muted text-xs mb-3">{moversThresholdNote}</p>}
            {belowFloorNote(moverFloor, rising.length) && <p className="text-muted text-xs mb-3">{belowFloorNote(moverFloor, rising.length)}</p>}
            <div className="grid gap-4">
              <div>
                <p className="text-guava-green text-xs font-semibold uppercase tracking-wider mb-2">Rising</p>
                {rising.length === 0 ? (
                  <p className="text-muted text-xs">
                    {'No rising items'}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {rising.map((item) => (
                      <li key={item.name} className="flex items-center justify-between text-xs">
                        <span className="text-text break-words min-w-0 mr-2" title={item.name}>{item.name}</span>
                        <span className="text-guava-green font-medium tabular-nums shrink-0">
                          {formatTrend(item.trend)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-guava-red-text text-xs font-semibold uppercase tracking-wider mb-2">Declining</p>
                {declining.length === 0 ? (
                  <p className="text-muted text-xs">
                    {'No declining items'}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {declining.map((item) => (
                      <li key={item.name} className="flex items-center justify-between text-xs">
                        <span className="text-text break-words min-w-0 mr-2" title={item.name}>{item.name}</span>
                        <span className="text-guava-red-text font-medium tabular-nums shrink-0">
                          {formatTrend(item.trend)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {newItems.length > 0 && (
              <div className="mt-4">
                <p className="text-text text-xs font-semibold uppercase tracking-wider mb-2">New in the last 7 days</p>
                <ul className="space-y-1.5">
                  {newItems.map((item) => (
                    <li key={item.name} className="flex items-center justify-between text-xs">
                      <span className="text-text break-words min-w-0 mr-2" title={item.name}>{item.name}</span>
                      <span className="text-muted tabular-nums shrink-0">{item.currentQty.toLocaleString('en-ZA')} sold · new</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          </CardContent>
        </Card>
      )}

      {/* Bar Chart: top 10 */}
      <Card className="hidden md:block">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Top 10 Items by Quantity</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-75 rounded-lg" />
          ) : top10.length > 0 ? (
            <div style={{ height: CHART_HEIGHT }}>
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: CHART_INITIAL_WIDTH, height: CHART_HEIGHT }}
              >
                <BarChart data={top10} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--color-muted)', fontSize: 10 }}
                    stroke="var(--color-border)"
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis tick={{ fill: 'var(--color-muted)', fontSize: 11 }} stroke="var(--color-border)" />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    cursor={BAR_HOVER_CURSOR}
                    formatter={(value: unknown) => [formatCount(numberValue(value)), 'Qty Sold']}
                  />
                  <Bar isAnimationActive={false} dataKey="totalQty" fill="var(--color-chart)" radius={[4, 4, 0, 0]} activeBar={BAR_ACTIVE_STYLE} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyAnalyticsPrompt message="No item data available" />
          )}
        </CardContent>
      </Card>

      </div>
    </div>
  )
}
