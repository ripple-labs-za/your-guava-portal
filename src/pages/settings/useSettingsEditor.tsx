import { CafeNameContext } from '@/components/layout/CafeNameContext'
import { useContext, useEffect, useMemo, type FormEvent } from 'react'
import { tradingHourHints } from '@/lib/tradingHoursHints'
import { timezoneSaveFailure } from '@/lib/timezones'
import api from '@/lib/api'
import type { TradingHoursEntry } from '@/types'
import { CAFE_NAME_MIN, CAFE_NAME_MAX, DAY_LABELS, invalidTradingDays } from '@/pages/settings/cafeSettings'
import { useCafeSettings } from '@/pages/settings/useCafeSettings'

export function useSettingsEditor() {
  const state = useCafeSettings()
  const publishName = useContext(CafeNameContext)
  const {
    isOwner, searchParams, setSearchParams, loaded, setLoaded, cafeName, setCafeName,
    cafeAddress, setCafeAddress, cafeAddressLine2, setCafeAddressLine2, cafeSuburb,
    setCafeSuburb, cafeCity, setCafeCity, cafePostalCode, setCafePostalCode, cafeProvince,
    setCafeProvince, cafeCountry, setCafeCountry, cafeLatitude, setCafeLatitude, cafeLongitude,
    setCafeLongitude, cafeTimezone, setCafeTimezone, setCafeState, setCafeError,
    setCafeNameInvalid, isEditingCafe, setIsEditingCafe, salesByDay, tradingHours,
    setTradingHours, setHoursState, setHoursError, setCopiedHours, isEditingHours,
    setIsEditingHours, openHours, openCafeEditor,
  } = state
  const buildLocationPayload = () => ({
    address: cafeAddress,
    addressLine2: cafeAddressLine2,
    suburb: cafeSuburb,
    city: cafeCity,
    postalCode: cafePostalCode,
    province: cafeProvince,
    country: cafeCountry,
    lat: cafeLatitude.trim() === '' ? '' : Number(cafeLatitude),
    lng: cafeLongitude.trim() === '' ? '' : Number(cafeLongitude),
  })

  const handleCafeSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!loaded) return
    // The form is noValidate, which makes the `required` attribute on the name
    // input inert, and this handler used to check only the coordinates. An empty
    // or one-character name therefore reached PUT /cafe/me and came back as raw
    // Mongoose text ("Path `name` is required.") in the red banner.
    // Reported at the field rather than in the banner at the foot of the form,
    // so the owner can see which of a dozen inputs is at fault.
    const trimmedName = cafeName.trim()
    if (trimmedName.length < CAFE_NAME_MIN || trimmedName.length > CAFE_NAME_MAX) {
      setCafeNameInvalid(true)
      setCafeError(undefined)
      setCafeState('idle')
      return
    }
    setCafeNameInvalid(false)
    const latitude = cafeLatitude.trim()
    const longitude = cafeLongitude.trim()
    if (Boolean(latitude) !== Boolean(longitude)) {
      setCafeError('Latitude and longitude must both be provided, or both left blank.')
      setCafeState('error')
      return
    }
    if (latitude && longitude) {
      const parsedLatitude = Number(latitude)
      const parsedLongitude = Number(longitude)
      if (!Number.isFinite(parsedLatitude) || parsedLatitude < -90 || parsedLatitude > 90) {
        setCafeError('Latitude must be a number between -90 and 90.')
        setCafeState('error')
        return
      }
      if (!Number.isFinite(parsedLongitude) || parsedLongitude < -180 || parsedLongitude > 180) {
        setCafeError('Longitude must be a number between -180 and 180.')
        setCafeState('error')
        return
      }
    }
    setCafeState('saving')
    setCafeError(undefined)
    try {
      await api.put('/cafe/me', {
        name: cafeName,
        location: buildLocationPayload(),
        ...(loaded.timezoneEditable && cafeTimezone && cafeTimezone !== loaded.cafeTimezone ? { timezone: cafeTimezone } : {}),
      })
      publishName?.(cafeName.trim())
      setLoaded((prev) =>
        prev
          ? {
              ...prev,
              cafeName,
              cafeAddress,
              cafeAddressLine2,
              cafeSuburb,
              cafeCity,
              cafePostalCode,
              cafeProvince,
              cafeCountry,
              cafeLatitude,
              cafeLongitude,
              cafeTimezone,
            }
          : prev
      )
      setCafeState('success')
      setIsEditingCafe(false)
      setTimeout(() => setCafeState('idle'), 3000)
    } catch (err: unknown) {
      const failure = timezoneSaveFailure(err)
      if (failure.locked) {
        setCafeTimezone(loaded.cafeTimezone)
        setLoaded((prev) => prev ? { ...prev, timezoneEditable: false } : prev)
      }
      setCafeError(failure.message || undefined)
      setCafeState('error')
    }
  }

  const handleCafeCancel = () => {
    if (!loaded) return
    const snapshot = loaded
    setCafeName(snapshot.cafeName)
    setCafeAddress(snapshot.cafeAddress)
    setCafeAddressLine2(snapshot.cafeAddressLine2)
    setCafeSuburb(snapshot.cafeSuburb)
    setCafeCity(snapshot.cafeCity)
    setCafePostalCode(snapshot.cafePostalCode)
    setCafeProvince(snapshot.cafeProvince)
    setCafeCountry(snapshot.cafeCountry)
    setCafeLatitude(snapshot.cafeLatitude)
    setCafeLongitude(snapshot.cafeLongitude)
    setCafeTimezone(snapshot.cafeTimezone)
    setCafeError(undefined)
    setCafeState('idle')
    setIsEditingCafe(false)
  }

  const updateDay = (dayOfWeek: number, patch: Partial<TradingHoursEntry>) => {
    setCopiedHours(false)
    setTradingHours((current) =>
      current.map((entry) => (entry.dayOfWeek === dayOfWeek ? { ...entry, ...patch } : entry))
    )
  }

  const handleHoursSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!loaded) return
    setHoursState('saving')
    setHoursError(undefined)
    const invalidDay = tradingHours.find(
      (entry) => entry.isOpen && entry.closeTime <= entry.openTime
    )
    if (invalidDay) {
      // The row itself already says what is wrong; the banner says that a save
      // was refused and points at the row, rather than repeating the sentence.
      setHoursError(`${DAY_LABELS[invalidDay.dayOfWeek]} has invalid hours. Fix the highlighted row before saving.`)
      setHoursState('error')
      return
    }
    try {
      await api.put('/cafe/me', { tradingHours })
      setLoaded((prev) => (prev ? { ...prev, tradingHours, tradingHoursSaved: true } : prev))
      setHoursState('success')
      setCopiedHours(false)
      setIsEditingHours(false)
      setTimeout(() => setHoursState('idle'), 3000)
    } catch (err: unknown) {
      const resp = err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
        : undefined
      setHoursError(resp || undefined)
      setHoursState('error')
    }
  }

  const handleHoursCancel = () => {
    if (!loaded) return
    const snapshot = loaded
    setTradingHours(snapshot.tradingHours.map((entry) => ({ ...entry })))
    setHoursError(undefined)
    setHoursState('idle')
    setCopiedHours(false)
    setIsEditingHours(false)
  }

  useEffect(() => {
    // Waits for the snapshot: loadCafe closes both editors when it resolves,
    // so opening one before that would be undone.
    if ((!openCafeEditor && !openHours) || !loaded) return
    if (isOwner && openCafeEditor) setIsEditingCafe(true)
    if (isOwner && openHours) setIsEditingHours(true)
    const next = new URLSearchParams(searchParams)
    next.delete('edit')
    setSearchParams(next, { replace: true })
  }, [openCafeEditor, openHours, loaded, isOwner, searchParams, setSearchParams])

  useEffect(() => {
    if (!isEditingCafe && !isEditingHours) return
    const form = document.getElementById(isEditingCafe ? 'cafe-editor' : 'hours-editor')
    form?.focus({ preventScroll: true })
    form?.scrollIntoView?.({ block: 'nearest' })
  }, [isEditingCafe, isEditingHours])

  const invalidDays = invalidTradingDays(tradingHours)
  const monday = tradingHours.find(entry => entry.dayOfWeek === 1)
  const copyWeekdays = () => {
    if (!monday) return
    setTradingHours(current => current.map(entry =>
      entry.dayOfWeek >= 2 && entry.dayOfWeek <= 5
        ? { ...entry, openTime: monday.openTime, closeTime: monday.closeTime, isOpen: monday.isOpen }
        : entry))
    setCopiedHours(true)
  }
  // States the contradiction; never resolves it. The owner may have closed a
  // day deliberately and the history may be stale, so this is a note beside
  // the control rather than an automatic change to their settings.
  const hintByDay = useMemo(() => {
    const map = new Map<number, number>()
    for (const hint of tradingHourHints(tradingHours, salesByDay)) {
      map.set(hint.dayOfWeek, hint.salesCount)
    }
    return map
  }, [tradingHours, salesByDay])

  const isCafeDirty =
    isEditingCafe &&
    Boolean(
      loaded &&
        (cafeTimezone !== loaded.cafeTimezone ||
          cafeName !== loaded.cafeName ||
          cafeAddress !== loaded.cafeAddress ||
          cafeAddressLine2 !== loaded.cafeAddressLine2 ||
          cafeSuburb !== loaded.cafeSuburb ||
          cafeCity !== loaded.cafeCity ||
          cafePostalCode !== loaded.cafePostalCode ||
          cafeProvince !== loaded.cafeProvince ||
          cafeCountry !== loaded.cafeCountry ||
          cafeLatitude !== loaded.cafeLatitude ||
          cafeLongitude !== loaded.cafeLongitude)
    )

  const isHoursDirty =
    isEditingHours &&
    Boolean(
      loaded &&
        tradingHours.some((entry, index) => {
          const original = loaded.tradingHours[index]
          return (
            !original ||
            entry.isOpen !== original.isOpen ||
            entry.openTime !== original.openTime ||
            entry.closeTime !== original.closeTime
          )
        })
    )

  // switchCafe in AuthContext calls window.location.reload(), and the cafe
  // switcher sits in the sidebar right next to whatever is being edited. Only a
  // beforeunload handler stands between seven rows of deliberate input and one
  // stray click.
  useEffect(() => {
    if (!isCafeDirty && !isHoursDirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isCafeDirty, isHoursDirty])

  return {
    ...state, handleCafeSave, handleCafeCancel, updateDay, handleHoursSave, handleHoursCancel,
    invalidDays, monday, copyWeekdays, hintByDay,
  } as const
}
