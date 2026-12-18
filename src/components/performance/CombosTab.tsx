import { PairRanking } from './PairRanking'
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

  if (!loading && combos.length) return <PairRanking combos={combos} sample={sample} period={period} />

  return (
    <Card>
      <CardHeader>
        <CardTitle>Frequently Bought Together</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
          </div>
        ) : (
          <EmptyAnalyticsPrompt message={period === '90d'
            ? 'No pairs yet. Pairs need two different items on the same receipt.'
            : 'No pairs in this period. Try a longer range or add receipts with two different items.'} />
        )}
      </CardContent>
    </Card>
  )
}
