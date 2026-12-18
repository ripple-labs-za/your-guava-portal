import { closedCellLabels, CLOSED_CELL_BORDER } from '@/lib/analyticsMovers'
import { type AnalyticsFailure } from '@/lib/analyticsErrors'
import { queriedWindowFrom, type RangeMeta, type QueriedWindow } from '@/lib/analyticsWindow'
import { type CSSProperties, useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import type { HeatmapCell, HeatmapMeta } from '@/types'
import { formatZAR, formatCount, type PeriodId, windowQuery, DAY_LABELS_BY_INDEX, DAY_ROWS, tradingHoursFrom, analyticsFailure, TabError } from '@/components/performance/report'

export function HeatmapTab({ period, onWindow }: { period: PeriodId; onWindow: (window: QueriedWindow | null) => void }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [cells, setCells] = useState<HeatmapCell[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AnalyticsFailure | null>(null)
  const [cursor, setCursor] = useState(0)
  const [chosen, setChosen] = useState<HeatmapCell | null>(null)
  const [hover, setHoveredCell] = useState<HeatmapCell | null>(null)
  // Sales from exports with dates but no times: the server leaves them out of every cell and says how many.
  const [withoutTime, setWithoutTime] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setCursor(0)
    setChosen(null)
    setHoveredCell(null)
    setError(null)
    api
      .get<{ heatmap: HeatmapCell[]; data?: HeatmapCell[]; meta?: RangeMeta & HeatmapMeta }>(`/analytics/heatmap?${windowQuery(period)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        onWindow(queriedWindowFrom(data.meta))
        setCells(data.heatmap || data.data || [])
        setWithoutTime(data.meta?.timeOfDay?.transactionsWithoutTime ?? 0)
      })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(analyticsFailure(err, 'Failed to load heatmap data')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [period, reloadKey, onWindow])

  const HOURS = useMemo(() => tradingHoursFrom(cells), [cells])
  // The backend always emits a complete 7x17 grid with an explicit zero for
  // every missing slot, so cells.length was never 0 and the empty branch was
  // dead code. A cafe with no imports was shown 119 confident dark squares and
  // tooltips reporting "R0 avg" — a measurement claim about a window nobody
  // measured.
  const hasActivity = useMemo(
    () => cells.some((cell) => (cell.revenue ?? 0) > 0 || (cell.transactions ?? 0) > 0),
    [cells]
  )

  const cellMap = useMemo(() => {
    const map = new Map<string, HeatmapCell>()
    cells.forEach((c) => map.set(`${c.dayOfWeek}-${c.hour}`, c))
    return map
  }, [cells])

  const maxRevenue = useMemo(() => Math.max(...cells.map((c) => c.revenue), 1), [cells])

  function getCellColor(revenue: number) {
    const intensity = revenue / maxRevenue
    if (intensity < 0.1) return 'var(--color-surface)'
    if (intensity < 0.25) return 'var(--color-confirmation)'
    if (intensity < 0.5) return 'var(--color-heat-mid)'
    if (intensity < 0.75) return 'var(--color-heat-high)'
    return 'var(--color-guava-green)'
  }

  const peak = cells.filter(c => c.revenue > 0 && c.isOpen !== false).sort((a,b) => b.revenue - a.revenue)[0]
  const hoveredCell = hover ?? chosen
  if (error) return <TabError error={error} onRetry={() => setReloadKey((key) => key + 1)} />

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Average Revenue Heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-75 rounded-lg" />
          ) : hasActivity ? (
            <div className="relative">
              {/* Tooltip. pointer-events-none so it cannot steal the hover from
                  the cell underneath it and flicker. */}
              {hoveredCell && (
                <div className="heat-readout" aria-live="polite">
                  <p className="text-text font-medium">
                    {DAY_LABELS_BY_INDEX[hoveredCell.dayOfWeek]} {String(hoveredCell.hour).padStart(2, '0')}:00
                  </p>
                  <p className="text-muted">{formatZAR(hoveredCell.revenue, 2)} avg</p>
                  <p className="text-muted">{formatCount(hoveredCell.transactions)} avg transactions</p>
                  {hoveredCell.isOpen === false && <p className="text-muted">Closed: outside your trading hours{hoveredCell.revenue > 0 ? '; sales shown were made while closed' : ''}</p>}
                  {(hoveredCell.observedDays ?? 0) > 0 && (
                    <p className="text-muted">{hoveredCell.observedDays} observed days</p>
                  )}
                </div>
              )}
              {!hoveredCell && <div className="heat-readout">
                {peak && <p className="font-semibold">Peak · {DAY_LABELS_BY_INDEX[peak.dayOfWeek]} {String(peak.hour).padStart(2,'0')}:00 · {formatZAR(peak.revenue,2)}</p>}
                <p className="text-muted">Select an hour to see the averages.</p>
              </div>}
              <div className="hour-grid" role="region" aria-label="Hourly revenue heatmap" tabIndex={0}>
                {/* A real table with real headers, and a focusable cell carrying
                    the figure in its accessible name. As a grid of empty divs
                    the whole tab was unreachable by keyboard and carried no
                    text at all, so its numbers did not exist for a screen
                    reader. */}
                <table style={{ "--hours": HOURS.length } as CSSProperties} className="table-fixed w-full border-separate border-spacing-0.5">
                  <caption className="sr-only">
                    Average revenue by day of week and hour
                  </caption>
                  <thead>
                    <tr>
                      <th className="w-10" />
                      {HOURS.map((h) => (
                        <th key={h} scope="col" className="text-center text-xs font-normal text-muted">
                          {String(h).padStart(2, '0')}<span className="max-sm:sr-only">:00</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAY_ROWS.map((row, y) => (
                      <tr key={row.value}>
                        <th scope="row" className="w-10 text-left text-xs font-normal text-muted">
                          {row.label}
                        </th>
                        {HOURS.map((hour, x) => {
                          const pos = y * HOURS.length + x
                          const cell = cellMap.get(`${row.value}-${hour}`)
                          const revenue = cell?.revenue ?? 0
                          const transactions = cell?.transactions ?? 0
                          const isClosed = cell?.isOpen === false
                          const labels = closedCellLabels({ day: row.value, hour, revenue, transactions, closed: isClosed })
                          return (
                            <td key={hour} className="p-0">
                              <button
                                type="button"
                                className={cn('relative block h-11 w-full rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green', !isClosed && 'hover:opacity-80')}
                                style={isClosed ? CLOSED_CELL_BORDER : undefined}
                                title={labels.title}
                                tabIndex={pos === cursor ? 0 : -1}
                                aria-pressed={chosen?.dayOfWeek === row.value && chosen.hour === hour}
                                onClick={() => {
                                  setCursor(pos)
                                  setChosen(cell ?? { dayOfWeek: row.value, hour, revenue: 0, transactions: 0 })
                                }}
                                onKeyDown={e => {
                                  const directions: Record<string,number> = {
                                    ArrowLeft: x ? -1 : 0, ArrowRight: x < HOURS.length - 1 ? 1 : 0,
                                    ArrowDown: HOURS.length, ArrowUp: -HOURS.length,
                                    Home: -x, End: HOURS.length - 1 - x,
                                  }
                                  if (!Object.prototype.hasOwnProperty.call(directions, e.key)) return
                                  e.preventDefault()
                                  const next = pos + directions[e.key]
                                  const target = e.currentTarget.closest('table')?.querySelectorAll('button')[next]
                                  if (target) {
                                    setCursor(next)
                                    target.focus()
                                  }
                                }}
                                data-peak={peak && peak.dayOfWeek === row.value && peak.hour === hour ? 'true' : undefined}
                                data-closed={isClosed ? 'true' : undefined}
                                aria-label={labels.label}
                                onMouseEnter={() =>
                                  setHoveredCell(cell ?? { dayOfWeek: row.value, hour, revenue: 0, transactions: 0 })
                                }
                                onMouseLeave={() => setHoveredCell(null)}
                                onFocus={() =>
                                  setHoveredCell(cell ?? { dayOfWeek: row.value, hour, revenue: 0, transactions: 0 })
                                }
                                onBlur={() => setHoveredCell(null)}
                              >
                                <span aria-hidden="true" data-closed-fill={isClosed ? 'true' : undefined} className="absolute inset-0 rounded-sm" style={{ backgroundColor: getCellColor(revenue), opacity: isClosed ? 0.4 : 1 }} />
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Legend */}
              <div className="flex items-center justify-end gap-1 mt-3">
                <span className="text-xs text-muted mr-1">Less</span>
                {['var(--color-surface)', 'var(--color-confirmation)', 'var(--color-heat-mid)', 'var(--color-heat-high)', 'var(--color-guava-green)'].map((color) => (
                  <div key={color} className="w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />
                ))}
                <span className="text-xs text-muted ml-1">More</span>
                <div className="relative w-3 h-3 rounded-sm ml-3" style={CLOSED_CELL_BORDER}><span className="absolute inset-0 opacity-40" style={{ backgroundColor: 'var(--color-guava-green)' }} /></div>
                <span className="text-xs text-muted ml-1">Closed</span>
              </div>
              {withoutTime > 0 && (
                <p className="mt-3 text-xs text-muted">
                  {withoutTime === 1
                    ? '1 sale in this window came from an export with dates but no times, so it is not in this heatmap.'
                    : `${withoutTime.toLocaleString('en-ZA')} sales in this window came from exports with dates but no times, so they are not in this heatmap.`}
                </p>
              )}
            </div>
          ) : withoutTime > 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-text text-sm font-medium">No time of day in these sales</p>
              <p className="text-muted text-sm mt-1 max-w-sm">
                The sales in this window came from exports with dates but no times, so there is no hour-of-day pattern to
                show. Map a Time column the next time you upload.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link to="/data-health">Upload sales data</Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-text text-sm font-medium">No trading activity in this window</p>
              <p className="text-muted text-sm mt-1 max-w-sm">
                Nothing has been imported for the selected range, so there is nothing to chart —
                this is not a measured result of zero.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link to="/data-health">Upload sales data</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
