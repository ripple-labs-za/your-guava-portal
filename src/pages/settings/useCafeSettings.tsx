import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { weekdaysWithSales } from '@/lib/tradingHoursHints'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import type { Cafe, HeatmapCell, TradingHoursEntry } from '@/types'
import { type SaveState, SALES_HINT_DAYS, ensureWeek, type LoadedSnapshot, type SettingsSectionId, SETTINGS_SECTIONS, isSettingsSectionId } from '@/pages/settings/cafeSettings'

export function useCafeSettings() {
  const { isOwner } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [loaded, setLoaded] = useState<LoadedSnapshot | null>(null)
  const [cafeName, setCafeName] = useState('')
  const [cafeAddress, setCafeAddress] = useState('')
  const [cafeAddressLine2, setCafeAddressLine2] = useState('')
  const [cafeSuburb, setCafeSuburb] = useState('')
  const [cafeCity, setCafeCity] = useState('')
  const [cafePostalCode, setCafePostalCode] = useState('')
  const [cafeProvince, setCafeProvince] = useState('')
  const [cafeCountry, setCafeCountry] = useState('')
  const [cafeLatitude, setCafeLatitude] = useState('')
  const [cafeLongitude, setCafeLongitude] = useState('')
  const [cafeTimezone, setCafeTimezone] = useState('')
  // These three sections used to be signposts with no information on them.
  // A summary of the current state makes each one worth opening.
  const [sectionSummary, setSectionSummary] = useState<{
    seatsUsed?: number
    seatsIncluded?: number
    locationsUsed?: number
    locationsIncluded?: number
    plan?: string
    factorsUnlocked?: number
    factorsTotal?: number
  }>({})
  const summarySequenceRef = useRef(0)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [cafeState, setCafeState] = useState<SaveState>('idle')
  const [cafeError, setCafeError] = useState<string | undefined>()
  const [cafeNameInvalid, setCafeNameInvalid] = useState(false)
  const [isEditingCafe, setIsEditingCafe] = useState(false)
  // Weekday transaction counts from the cafe's own sales, so the hours on this
  // screen can be checked against them. Best-effort: a cafe with no history
  // yet, or a failed request, must not be told its hours are wrong.
  const [salesByDay, setSalesByDay] = useState<Map<number, number>>(new Map())
  const [tradingHours, setTradingHours] = useState<TradingHoursEntry[]>([])
  const [hoursState, setHoursState] = useState<SaveState>('idle')
  const [hoursError, setHoursError] = useState<string | undefined>()
  const [copiedHours, setCopiedHours] = useState(false)
  const [isEditingHours, setIsEditingHours] = useState(false)
  const requestedSection = searchParams.get('section')
  // Today and Factors send owners here with "Set cafe location". The latitude
  // and longitude they were promised live behind the Edit button, so landing
  // on the read-only summary reads as the wrong page. Open the editor for
  // them; the instruction is spent once carried out, so the parameter is
  // dropped from the URL and a reload does not reopen it.
  const openHours = searchParams.get('edit') === 'hours'
  const openCafeEditor = searchParams.get('edit') === 'cafe'
  const requestedSectionId = isSettingsSectionId(requestedSection) ? requestedSection : 'general'
  const visibleSections = SETTINGS_SECTIONS.filter((section) => !section.ownerOnly || isOwner)
  const activeSection = visibleSections.some((section) => section.id === requestedSectionId)
    ? requestedSectionId
    : 'general'

  const selectSection = (sectionId: SettingsSectionId) => {
    if (sectionId === 'general') {
      setSearchParams({})
      return
    }
    setSearchParams({ section: sectionId })
  }

  const applySnapshot = (snapshot: LoadedSnapshot) => {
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
    setTradingHours(snapshot.tradingHours)
  }

  useEffect(() => {
    const controller = new AbortController()
    // An explicit window, because the hint quotes the number and an
    // unqualified count is uncheckable: with no dates the endpoint returns the
    // cafe's whole history, so a Sunday given up a year ago would be argued
    // with forever. Eight weeks is what the forecast engine reasons over, so
    // the two messages describe the same span rather than quoting different
    // numbers for the same fact.
    api
      .get<{ heatmap?: HeatmapCell[]; data?: HeatmapCell[] }>(
        `/analytics/heatmap?days=${SALES_HINT_DAYS}`,
        { signal: controller.signal }
      )
      .then(({ data }) => setSalesByDay(weekdaysWithSales(data.heatmap || data.data || [])))
      .catch(() => setSalesByDay(new Map()))
    return () => controller.abort()
  }, [])

  const loadCafe = useCallback(async (signal?: AbortSignal) => {
    setLoadState('loading')
    setLoaded(null)
    setIsEditingCafe(false)
    setCopiedHours(false)
    setIsEditingHours(false)
    try {
      const { data } = await api.get<{ success: boolean; cafe: Cafe }>('/cafe/me', { signal })
      // Best-effort: the page still works fully if either call fails.
      const summarySequence = (summarySequenceRef.current += 1)
      void (async () => {
        const [accountRes, factorRes] = await Promise.allSettled([
          api.get('/account', { signal }),
          api.get('/forecasts/factors', { signal }),
        ])
        // Promise.allSettled turns an abort into a rejection, so an aborted pair
        // produced an empty object that overwrote a good summary. Only the most
        // recent load may write, and a partial result merges rather than clears.
        if (signal?.aborted || summarySequence !== summarySequenceRef.current) return
        const next: typeof sectionSummary = {}
        if (accountRes.status === 'fulfilled') {
          const usage = accountRes.value.data?.account?.usage
          next.seatsUsed = usage?.seats?.used
          next.seatsIncluded = usage?.seats?.included
          next.locationsUsed = usage?.locations?.used
          next.locationsIncluded = usage?.locations?.included
          next.plan = accountRes.value.data?.account?.organization?.plan
        }
        if (factorRes.status === 'fulfilled') {
          const ent = factorRes.value.data?.entitlements
          next.factorsUnlocked = ent?.unlockedKeys?.length
          next.factorsTotal = (ent?.unlockedKeys?.length ?? 0) + (ent?.lockedKeys?.length ?? 0)
        }
        setSectionSummary((prev) => ({ ...prev, ...next }))
      })()
      if (!data?.cafe) throw new Error('Cafe response was empty')
        const cafe = data.cafe
        const snapshot: LoadedSnapshot = {
          cafeName: cafe.name || '',
          cafeAddress: cafe.location?.address || '',
          cafeAddressLine2: cafe.location?.addressLine2 || '',
          cafeSuburb: cafe.location?.suburb || '',
          cafeCity: cafe.location?.city || '',
          cafePostalCode: cafe.location?.postalCode || '',
          cafeProvince: cafe.location?.province || '',
          cafeCountry: cafe.location?.country || '',
          cafeLatitude: cafe.location?.lat == null ? '' : String(cafe.location.lat),
          cafeLongitude: cafe.location?.lng == null ? '' : String(cafe.location.lng),
          cafeTimezone: cafe.timezone || '',
          timezoneEditable: cafe.timezoneEditable === true,
          tradingHours: ensureWeek(cafe.tradingHours),
          tradingHoursSaved: cafe.tradingHoursSaved !== false,
        }
        setLoaded(snapshot)
        applySnapshot(snapshot)
      setLoadState('ready')
    } catch {
      if (signal?.aborted) return
      setCafeName('')
      setCafeAddress('')
      setCafeAddressLine2('')
      setCafeSuburb('')
      setCafeCity('')
      setCafePostalCode('')
      setCafeProvince('')
      setCafeCountry('')
      setCafeLatitude('')
      setCafeLongitude('')
      setCafeTimezone('')
      setTradingHours([])
      setLoadState('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadCafe(controller.signal)
    return () => controller.abort()
  }, [loadCafe])

  return {
    isOwner, searchParams, setSearchParams, loaded, setLoaded, cafeName, setCafeName,
    cafeAddress, setCafeAddress, cafeAddressLine2, setCafeAddressLine2, cafeSuburb,
    setCafeSuburb, cafeCity, setCafeCity, cafePostalCode, setCafePostalCode, cafeProvince,
    setCafeProvince, cafeCountry, setCafeCountry, cafeLatitude, setCafeLatitude, cafeLongitude,
    setCafeLongitude, cafeTimezone, setCafeTimezone, sectionSummary, loadState, cafeState,
    setCafeState, cafeError, setCafeError, cafeNameInvalid, setCafeNameInvalid, isEditingCafe,
    setIsEditingCafe, salesByDay, tradingHours, setTradingHours, hoursState, setHoursState,
    hoursError, setHoursError, copiedHours, setCopiedHours, isEditingHours, setIsEditingHours,
    openHours, openCafeEditor, visibleSections, activeSection, selectSection, loadCafe,
  } as const
}
