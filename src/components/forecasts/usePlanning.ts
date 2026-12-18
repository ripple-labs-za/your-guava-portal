import { useState, useEffect } from 'react'
import api from '@/lib/api'
import type { Forecast } from '@/types'
import type { AccuracyPayload } from '@/lib/historyAccuracy'

interface WeekMeta {
  expectedDays: number
  generatedDays: number
  failedDays: { dateKey: string; message: string }[]
  isPartial: boolean
  insufficientData: boolean
  insufficientDays: string[]
}

export function usePlanning() {
  const [futureForecasts, setFutureForecasts] = useState<Forecast[]>([])
  const [pastForecasts, setPastForecasts] = useState<Forecast[]>([])
  const [accuracy, setAccuracy] = useState<AccuracyPayload | null>(null)
  const [weekMeta, setWeekMeta] = useState<WeekMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [supportingDataError, setSupportingDataError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    setSupportingDataError(false)

    Promise.allSettled([
      api.get<{ forecasts: Forecast[]; meta?: WeekMeta }>('/forecasts/week', { signal: controller.signal }),
      api.get<{ forecasts: Forecast[] }>('/forecasts/recent', { signal: controller.signal }),
      api.get<AccuracyPayload>('/forecasts/accuracy', { signal: controller.signal }),
    ]).then(([weekResult, recentResult, accuracyResult]) => {
      if (controller.signal.aborted) return
      if (weekResult.status === 'rejected') {
        setLoadError('Forecasts could not be loaded. Your existing data has not been removed.')
        return
      }

      setFutureForecasts(weekResult.value.data.forecasts || [])
      setWeekMeta(weekResult.value.data.meta || null)
      setPastForecasts(recentResult.status === 'fulfilled' ? recentResult.value.data.forecasts || [] : [])
      setAccuracy(accuracyResult.status === 'fulfilled' ? accuracyResult.value.data : null)
      setSupportingDataError(recentResult.status === 'rejected' || accuracyResult.status === 'rejected')
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })

    return () => controller.abort()
  }, [reloadKey])

  return { futureForecasts, pastForecasts, accuracy, weekMeta, loading, loadError, supportingDataError, setReloadKey }
}
