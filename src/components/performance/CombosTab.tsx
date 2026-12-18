import { comboSampleCaption, type AnalyticsFailure, type ComboSampleMeta } from '@/lib/analyticsErrors'
import { queriedWindowFrom, type RangeMeta, type QueriedWindow } from '@/lib/analyticsWindow'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import { type PeriodId, type ComboItem, windowQuery, analyticsFailure, TabError, EmptyAnalyticsPrompt } from '@/components/performance/report'

export function CombosTab({ period, onWindow }: { period: PeriodId; onWindow: (window: QueriedWindow | null) => void }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [combos, setCombos] = useState<ComboItem[]>([])
  const [sample, setSample] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AnalyticsFailure | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api
      .get<{ data: ComboItem[]; meta?: RangeMeta & ComboSampleMeta }>(`/analytics/combos?${windowQuery(period)}`, { signal: controller.signal })
      .then(({ data: res }) => {
        if (controller.signal.aborted) return
        onWindow(queriedWindowFrom(res.meta))
        setCombos(res.data || [])
        setSample(comboSampleCaption(res.meta))
      })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(analyticsFailure(err, 'Failed to load combo data')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [period, reloadKey, onWindow])

  if (error) return <TabError error={error} onRetry={() => setReloadKey((key) => key + 1)} />

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Frequently Bought Together</CardTitle>
          <p className="text-muted text-xs mt-1">
            Use these to design bundle deals or stock paired items together.
          </p>
          {sample && !loading && (
            <p className='text-muted text-xs mt-1'>
              {sample}
            </p>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : combos.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 pr-4 text-muted font-medium">Pair</th>
                    <th className="text-right py-2 pl-4 text-muted font-medium">Times sold together</th>
                  </tr>
                </thead>
                <tbody>
                  {combos.map((combo, idx) => (
                    <tr key={idx} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-4 text-text">
                        {combo.pair[0]} + {combo.pair[1]}
                      </td>
                      <td className="py-2.5 pl-4 text-right text-text tabular-nums font-medium">
                        {combo.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyAnalyticsPrompt message="Need more transactions with 2+ items to surface combos." />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
