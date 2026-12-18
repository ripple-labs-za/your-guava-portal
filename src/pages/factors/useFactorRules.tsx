import { useMemo, type FormEvent } from 'react'
import api from '@/lib/api'
import { eventDayKey, toLocalDateOnly } from '@/lib/date'
import { isWeatherAvailable, signalFix, weatherUnavailableReason } from '@/lib/forecastSignals'
import type { ForecastFactorEntitlements, ForecastFactorSettings, LocalEvent } from '@/types'
import { type FactorStatus } from '@/pages/factors/FactorFields'
import { activeFactorKey, dayAvailability } from '@/pages/factors/factorAvailability'
import { useFactorData } from '@/pages/factors/useFactorData'

export function useFactorRules() {
  const state = useFactorData()
  const {
    isOwner, settings, setSettings, defaults, entitlements, setEntitlements, factorStatus,
    setFactorStatus, events, setEvents, forecasts, setSaving, setEventSaving, deletingEventId,
    setDeletingEventId, setConfirmingEventId, eventName, setEventName, eventDate, setEventDate,
    eventImpact, setEventImpact, eventImpactPct, setEventImpactPct, eventNotes, setEventNotes,
    eventRecurring, setEventRecurring, showNotice, load,
  } = state
  const forecastDays = useMemo(
    () => forecasts.filter((forecast) => dayAvailability(forecast) !== 'awaiting_history'),
    [forecasts]
  )
  const awaitingDays = useMemo(
    () => forecasts.filter((forecast) => dayAvailability(forecast) === 'awaiting_history'),
    [forecasts]
  )
  const readyDays = useMemo(
    () => forecasts.filter((forecast) => dayAvailability(forecast) === 'ready'),
    [forecasts]
  )
  // Coordinates are a cafe-level setting, so every row in the table repeats the
  // same reason. The fact belongs on each row; the action belongs once.
  const weatherFix = useMemo(() => {
    const blocked = forecasts.find((forecast) => !isWeatherAvailable(forecast.signals.weather))
    return blocked ? signalFix(weatherUnavailableReason(blocked.signals.weather)) : null
  }, [forecasts])

  // A week whose only forecast days are closed ones says nothing about factors.
  const awaitingHistory = readyDays.length === 0 && awaitingDays.length > 0
  const awaitingReason =
    awaitingDays.map((forecast) => forecast.availability?.reason).find(Boolean) || ''

  const activeFactors = useMemo(
    () => forecastDays.flatMap((forecast) => forecast.factors || []).filter((factor) => factor.active),
    [forecastDays]
  )

  const factorCounts = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; effect?: string }>()
    activeFactors.forEach((factor) => {
      const key = activeFactorKey(factor)
      const current = counts.get(key) || { label: factor.label, count: 0, effect: factor.effect }
      counts.set(key, { ...current, count: current.count + 1, effect: factor.effect || current.effect })
    })
    return [...counts.values()].sort((a, b) => b.count - a.count)
  }, [activeFactors])

  // "Next event" took whatever /events happened to return first and never
  // checked the date, so it could name an event that already happened — the
  // card an owner reads to decide whether a factor is about to fire.
  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => eventDayKey(a).localeCompare(eventDayKey(b))),
    [events]
  )
  const todayKey = toLocalDateOnly(new Date())
  const upcomingEvents = useMemo(
    () => sortedEvents.filter((event) => eventDayKey(event) >= todayKey),
    [sortedEvents, todayKey]
  )
  const nextEvent = upcomingEvents[0]
  const activeEventDays = forecastDays.filter((forecast) => (forecast.signals.events || []).length > 0).length

  const defaultEventPct = (impact: 'low' | 'medium' | 'high') => {
    if (!settings) return impact === 'high' ? 35 : impact === 'medium' ? 20 : 10
    if (impact === 'high') return settings.events.highPct
    if (impact === 'medium') return settings.events.mediumPct
    return settings.events.lowPct
  }

  const entitlementFor = (keyOrSection: string) =>
    entitlements?.factors.find((factor) => factor.key === keyOrSection || factor.section === keyOrSection)

  const isUnlocked = (keyOrSection: string) => entitlementFor(keyOrSection)?.unlocked ?? true
  const statusFor = (key: string) => factorStatus.find((entry) => entry.key === key)
  // A rule field is editable only where the save will be accepted: on a plan that unlocks it, by the owner (the API
  // refuses a manager's PUT with 403, and an editable field with a disabled Save invited exactly that; FB-018).
  const canEditRule = (keyOrSection: string) => isOwner && isUnlocked(keyOrSection)
  const lockedCount = entitlements?.lockedKeys.length ?? 0
  const unlockedCount = entitlements?.unlockedKeys.length ?? 0
  const planLabel = entitlements?.plan ? entitlements.plan[0].toUpperCase() + entitlements.plan.slice(1) : 'Starter'
  const eventsUnlocked = isUnlocked('events')

  const updateNumber = <
    Section extends keyof ForecastFactorSettings,
    Key extends keyof ForecastFactorSettings[Section]
  >(section: Section, key: Key, value: string) => {
    const raw = value.trim()
    // "" is what a number input reports for "-", "-." and every other
    // in-progress value, and Number("") is a perfectly finite 0. Leaving state
    // alone until the text is a real number is what keeps the sign.
    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') return
    const parsed = Number(raw)
    setSettings((current) => {
      if (!current || !Number.isFinite(parsed)) return current
      return {
        ...current,
        [section]: {
          ...current[section],
          [key]: parsed,
        },
      }
    })
  }

  const updateBoolean = <
    Section extends keyof ForecastFactorSettings,
    Key extends keyof ForecastFactorSettings[Section]
  >(section: Section, key: Key, value: boolean) => {
    setSettings((current) => {
      if (!current) return current
      return {
        ...current,
        [section]: {
          ...current[section],
          [key]: value,
        },
      }
    })
  }

  const resetSettings = () => {
    if (defaults) setSettings(defaults)
  }

  const saveSettings = async () => {
    if (!settings) return
    setSaving(true)
    try {
      const { data } = await api.put<{
        settings: ForecastFactorSettings
        entitlements: ForecastFactorEntitlements
        status?: FactorStatus[]
      }>('/forecasts/factors', { settings })
      setSettings(data.settings)
      setEntitlements(data.entitlements)
      if (data.status) setFactorStatus(data.status)
      showNotice('success', 'Factors saved. Future forecasts will regenerate.')
      await load()
    } catch (err) {
      // A plan-locked change comes back as 402 with a message naming the plan;
      // surface it instead of a generic failure the operator cannot act on.
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      showNotice('error', message || 'Could not save factors.')
    } finally {
      setSaving(false)
    }
  }

  const addEvent = async (event: FormEvent) => {
    event.preventDefault()
    if (!eventsUnlocked) {
      showNotice('error', 'Local event factors unlock on Growth.')
      return
    }
    if (!eventName || !eventDate) return
    setEventSaving(true)
    try {
      const { data } = await api.post<{ event: LocalEvent }>('/events', {
        name: eventName,
        date: eventDate,
        impact: eventImpact,
        impactPct: eventImpactPct === '' ? undefined : Number(eventImpactPct),
        notes: eventNotes || undefined,
        recurring: eventRecurring,
      })
      setEvents((current) => [...current, data.event].sort((a, b) => eventDayKey(a).localeCompare(eventDayKey(b))))
      setEventName('')
      setEventDate('')
      setEventImpact('medium')
      setEventImpactPct('')
      setEventNotes('')
      setEventRecurring(false)
      showNotice('success', 'Event added.')
      await load()
    } catch {
      showNotice('error', 'Could not add event.')
    } finally {
      setEventSaving(false)
    }
  }

  // A local event carries the owner's own knowledge — a market day, a street
  // closure — and is unrecoverable once deleted, so the row's control must not
  // fire twice on a double click.
  const deleteEvent = async (id: string) => {
    if (deletingEventId) return
    setDeletingEventId(id)
    try {
      await api.delete(`/events/${id}`)
      setEvents((current) => current.filter((event) => event._id !== id))
      setConfirmingEventId(null)
      showNotice('success', 'Event removed.')
      await load()
    } catch {
      showNotice('error', 'Could not remove event.')
    } finally {
      setDeletingEventId(null)
    }
  }

  return {
    ...state, forecastDays, awaitingDays, weatherFix, awaitingHistory, awaitingReason,
    factorCounts, sortedEvents, todayKey, nextEvent, activeEventDays, defaultEventPct,
    entitlementFor, isUnlocked, statusFor, canEditRule, lockedCount, unlockedCount, planLabel,
    eventsUnlocked, updateNumber, updateBoolean, resetSettings, saveSettings, addEvent,
    deleteEvent,
  } as const
}
