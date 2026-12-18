import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import api from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type { EventSalesEffect, Forecast, ForecastFactorEntitlements, ForecastFactorSettings, LocalEvent } from '@/types'
import { type Notice, type FactorTab, FACTOR_TABS, nextFactorTab } from '@/pages/factors/factorLabels'
import { type FactorStatus } from '@/pages/factors/FactorFields'

export function useFactorData() {
  // Factor rules are model configuration: the server refuses a manager's PUT (BE-02-T05), so the page says so up front.
  const { isOwner } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = FACTOR_TABS.find(({ key }) => key === params.get('view'))?.key ?? 'live'
  const setTab = (view: FactorTab) => {
    const next = new URLSearchParams(params)
    next.set('view', view)
    setParams(next, { replace: true })
  }
  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextFactorTab(tab, event.key)
    if (!next) return
    event.preventDefault()
    setTab(next)
    document.getElementById(`factor-tab-${next}`)?.focus()
  }
  const [settings, setSettings] = useState<ForecastFactorSettings | null>(null)
  const [defaults, setDefaults] = useState<ForecastFactorSettings | null>(null)
  const [entitlements, setEntitlements] = useState<ForecastFactorEntitlements | null>(null)
  const [factorStatus, setFactorStatus] = useState<FactorStatus[]>([])
  const [factorsLoadFailed, setFactorsLoadFailed] = useState(false)
  const [events, setEvents] = useState<LocalEvent[]>([])
  const [eventEffects, setEventEffects] = useState<EventSalesEffect[]>([])
  const [eventEffectSummary, setEventEffectSummary] = useState<{
    eventsAnalyzed: number
    avgRevenueImpactPct: number | null
    aboveExpected: number
    belowExpected: number
    insufficientData: number
  } | null>(null)
  const [forecasts, setForecasts] = useState<Forecast[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [eventSaving, setEventSaving] = useState(false)
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null)
  const [confirmingEventId, setConfirmingEventId] = useState<string | null>(null)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [weekRequestFailed, setWeekRequestFailed] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [supportingDataWarning, setSupportingDataWarning] = useState('')
  const [eventName, setEventName] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventImpact, setEventImpact] = useState<'low' | 'medium' | 'high'>('medium')
  const [eventImpactPct, setEventImpactPct] = useState('')
  const [eventNotes, setEventNotes] = useState('')
  const [eventRecurring, setEventRecurring] = useState(false)

  // One timer, cleared on the next notice and on unmount. A bare setTimeout per
  // notice meant a save at t=0 cleared a delete's confirmation at t=4s, two
  // seconds after it appeared — and notices are the only feedback channel on
  // this page, so losing one can hide why a save was refused.
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearNoticeTimer = () => {
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current)
      noticeTimer.current = null
    }
  }

  const showNotice = (type: 'success' | 'error', message: string) => {
    clearNoticeTimer()
    setNotice({ type, message })
    // Errors stay until dismissed. A 402 naming the plan is the only
    // explanation the owner gets, and four seconds is not a reading window.
    if (type === 'success') {
      noticeTimer.current = setTimeout(() => setNotice(null), 10000)
    }
  }

  useEffect(() => clearNoticeTimer, [])

  const load = async () => {
    setLoading(true)
    setSupportingDataWarning('')
    setFactorsLoadFailed(false)
    try {
      const [factorRes, eventRes, effectRes, weekRes] = await Promise.all([
        api.get<{
          defaults: ForecastFactorSettings
          settings: ForecastFactorSettings
          entitlements: ForecastFactorEntitlements
          status?: FactorStatus[]
        }>('/forecasts/factors'),
        api.get<{ events: LocalEvent[] }>('/events'),
        api.get<{
          effects: EventSalesEffect[]
          summary: {
            eventsAnalyzed: number
            avgRevenueImpactPct: number | null
            aboveExpected: number
            belowExpected: number
            insufficientData: number
          }
        }>('/events/effects').catch(() => null),
        api.get<{ forecasts: Forecast[] }>('/forecasts/week').catch(() => null),
      ])
      setDefaults(factorRes.data.defaults)
      setSettings(factorRes.data.settings)
      setEntitlements(factorRes.data.entitlements)
      setFactorStatus(factorRes.data.status ?? [])
      setEvents(eventRes.data.events)
      setEventEffects(effectRes?.data.effects || [])
      setEventEffectSummary(effectRes?.data.summary || null)
      setForecasts(weekRes?.data.forecasts || [])
      setWeekRequestFailed(!weekRes)
      const unavailable = [
        !weekRes ? 'live forecast factors' : '',
        !effectRes ? 'historical event effects' : '',
      ].filter(Boolean)
      if (unavailable.length > 0) {
        setSupportingDataWarning(
          `${unavailable.join(' and ')} could not be loaded. Empty values below do not mean that no factors or effects exist.`
        )
      }
    } catch {
      // `settings` stays null, which the Rules tab now renders as an explicit
      // retry state rather than falling through to the Events UI. The page says
      // so with a retry, and its counts read "—", not 0 (UAT-14-S22).
      setFactorsLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Only days the engine actually answered may be counted. A day still
  // building history has no factors to report, so including it would understate
  // nothing but overstate the denominator.

  return {
    isOwner, tab, setTab, onTabKeyDown, settings, setSettings, defaults, entitlements,
    setEntitlements, factorStatus, setFactorStatus, factorsLoadFailed, events, setEvents,
    eventEffects, eventEffectSummary, forecasts, loading, saving, setSaving, eventSaving,
    setEventSaving, deletingEventId, setDeletingEventId, confirmingEventId,
    setConfirmingEventId, editingEventId, setEditingEventId, weekRequestFailed, notice,
    setNotice, supportingDataWarning, eventName, setEventName, eventDate, setEventDate,
    eventImpact, setEventImpact, eventImpactPct, setEventImpactPct, eventNotes, setEventNotes,
    eventRecurring, setEventRecurring, clearNoticeTimer, showNotice, load,
  } as const
}
