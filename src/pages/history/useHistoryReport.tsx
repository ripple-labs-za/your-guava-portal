import { useEffect, useMemo, useRef, useState } from 'react'
import api from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { historyBackfillBatch, historyBackfillFailure, historyBackfillNote, type HistoryBackfillFailure } from '@/lib/historyBackfill'
import type { ForecastFactorEntitlements, ForecastFactorSettings, ForecastHistoryResponse, ForecastHistoryRow } from '@/types'
import { HISTORY_PAGE_SIZE, HISTORY_BACKFILL_BATCH_SIZE, HISTORY_BACKFILL_TIMEOUT_MS } from '@/pages/history/historyLabels'

export function useHistoryReport() {
  const { user } = useAuth()
  const isOwner = user?.role === 'owner'
  const canSpendCredits = isOwner || Boolean(user?.permissions?.canSpendCredits)
  const buildingRef = useRef(false)
  const [days, setDays] = useState(90)
  const [page, setPage] = useState(1)
  const [history, setHistory] = useState<ForecastHistoryRow[]>([])
  const [meta, setMeta] = useState<ForecastHistoryResponse['meta'] | null>(null)
  const [pagination, setPagination] = useState<ForecastHistoryResponse['pagination'] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [buildingHistory, setBuildingHistory] = useState(false)
  // Kept apart from `error`, which belongs to the page load. Putting a backfill
  // failure there unmounted the table, the accuracy panels and the learning
  // panel, so a failed extra batch read as if the history had been lost.
  const [backfillError, setBackfillError] = useState<HistoryBackfillFailure | null>(null)
  const [backfillNote, setBackfillNote] = useState<string | null>(null)
  const [learningConfig, setLearningConfig] = useState<{
    entitlements: ForecastFactorEntitlements | null
    settings: ForecastFactorSettings | null
    failed: boolean
  } | null>(null)

  // The learning correction is a Pro feature and the factor rules can switch it off. Without these the panel assumed
  // it was on and told a Starter owner the correction was "Waiting for history" (UAT-06-S02), so it waits for them.
  useEffect(() => {
    let cancelled = false
    api
      .get<{ entitlements: ForecastFactorEntitlements; settings: ForecastFactorSettings }>('/forecasts/factors')
      .then(({ data }) => {
        if (!cancelled) setLearningConfig({ entitlements: data.entitlements ?? null, settings: data.settings ?? null, failed: false })
      })
      .catch(() => {
        if (!cancelled) setLearningConfig({ entitlements: null, settings: null, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    api
      .get<ForecastHistoryResponse>('/forecasts/history', {
        params: { days, page, limit: HISTORY_PAGE_SIZE },
      })
      .then(({ data }) => {
        if (cancelled) return
        setHistory(data.history || data.rows || [])
        setMeta(data.meta)
        setPagination(data.pagination || null)
      })
      .catch(() => {
        if (cancelled) return
        setHistory([])
        setMeta(null)
        setPagination(null)
        setError('History could not be loaded.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [days, page, refreshNonce])

  const buildNextHistoryBatch = async () => {
    if (buildingRef.current || !canSpendCredits) return
    buildingRef.current = true
    setBuildingHistory(true)
    setBackfillError(null)
    setBackfillNote(null)
    try {
      const { data } = await api.get<ForecastHistoryResponse>('/forecasts/history', {
        params: {
          days,
          page,
          limit: HISTORY_PAGE_SIZE,
          backfill: 'sync',
          backfillLimit: batch.days || HISTORY_BACKFILL_BATCH_SIZE,
        },
        timeout: HISTORY_BACKFILL_TIMEOUT_MS,
      })
      setHistory(data.history || data.rows || [])
      setMeta(data.meta)
      setPagination(data.pagination || null)
      setBackfillNote(historyBackfillNote(data.meta?.generated ?? 0, data.meta?.pendingDays ?? 0))
    } catch (err) {
      const failure = historyBackfillFailure(err, isOwner)
      setBackfillError(failure)
      if (failure.reload) setRefreshNonce((value) => value + 1)
    } finally {
      buildingRef.current = false
      setBuildingHistory(false)
    }
  }

  const batch = historyBackfillBatch(meta)

  const varianceTone = useMemo(() => {
    if (!meta || meta.variance === 0) return 'neutral'
    return meta.variance > 0 ? 'good' : 'bad'
  }, [meta])
  const pageInfo = pagination || {
    total: history.length,
    page: 1,
    limit: HISTORY_PAGE_SIZE,
    pages: 1,
  }
  const rowStart = pageInfo.total === 0 ? 0 : (pageInfo.page - 1) * pageInfo.limit + 1
  const rowEnd = Math.min(pageInfo.page * pageInfo.limit, pageInfo.total)
  const showPagination = pageInfo.total > pageInfo.limit
  const selectPeriod = (nextDays: number) => {
    setDays(nextDays)
    setPage(1)
  }

  return {
    canSpendCredits, days, setPage, history, meta, loading, error, setRefreshNonce,
    buildingHistory, backfillError, backfillNote, learningConfig, buildNextHistoryBatch, batch,
    varianceTone, pageInfo, rowStart, rowEnd, showPagination, selectPeriod,
  } as const
}
