import { useState, useEffect, useMemo, useCallback } from 'react'
import { ChevronLeft, ChevronRight, Plus } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadFailed, loadFailureReason } from '@/components/ui/load-failed'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import type { Shift, StaffMember, ShiftSummary } from '@/types'
import { DAYS, getWeekStart, addDays, formatDateISO, formatDateShort } from '@/pages/roster/shiftDates'
import { AddShiftForm, ShiftCard, StaffSidebar } from '@/pages/roster/ShiftEditor'

// ── Main ─────────────────────────────────────────────────────────────────────

export default function Roster() {
  const { isOwner } = useAuth()
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()))
  const [shifts, setShifts] = useState<Shift[]>([])
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [summaries, setSummaries] = useState<ShiftSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [addingDay, setAddingDay] = useState<string | null>(null)
  const [shiftsFailure, setShiftsFailure] = useState<string | null>(null)
  const [sidebarFailure, setSidebarFailure] = useState<string | null>(null)

  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart])

  const loadData = useCallback(async () => {
    setLoading(true)
    const startDate = formatDateISO(weekStart)
    const endDate = formatDateISO(weekEnd)
    try {
      const [shiftsResult, staffResult, summaryResult] = await Promise.allSettled([
        api.get<{ shifts: Shift[] }>(`/shifts?startDate=${startDate}&endDate=${endDate}`),
        api.get<{ staff: StaffMember[] }>('/staff'),
        api.get<{ summary: ShiftSummary[]; summaries?: ShiftSummary[] }>(
          `/shifts/summary?startDate=${startDate}&endDate=${endDate}`
        ),
      ])
      setShiftsFailure(shiftsResult.status === 'rejected' ? loadFailureReason(shiftsResult.reason) : null)
      setShifts(shiftsResult.status === 'fulfilled' ? shiftsResult.value.data?.shifts ?? [] : [])
      const isRejected = (result: PromiseSettledResult<unknown>): result is PromiseRejectedResult => result.status === 'rejected'
      const sidebarRejection = [staffResult, summaryResult].find(isRejected)
      setSidebarFailure(sidebarRejection ? loadFailureReason(sidebarRejection.reason) : null)
      setStaffList(staffResult.status === 'fulfilled' ? staffResult.value.data?.staff ?? [] : [])
      const summary = summaryResult.status === 'fulfilled' ? summaryResult.value.data : undefined
      setSummaries(summary?.summary ?? summary?.summaries ?? [])
    } finally {
      setLoading(false)
    }
  }, [weekStart, weekEnd])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Group shifts by date
  const shiftsByDate = useMemo(() => {
    const map = new Map<string, Shift[]>()
    shifts.forEach((s) => {
      const key = s.date.split('T')[0]
      const arr = map.get(key) ?? []
      arr.push(s)
      map.set(key, arr)
    })
    return map
  }, [shifts])

  async function handleAddShift(data: { staffId: string; date: string; startTime: string; endTime: string; notes: string }) {
    await api.post('/shifts', data)
    setAddingDay(null)
    await loadData()
  }

  function goThisWeek() {
    setWeekStart(getWeekStart(new Date()))
  }

  return (
    <AppLayout title="Roster">
      {/* Week Navigation */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Button aria-label="Previous week" variant="outline" size="icon" onClick={() => setWeekStart(addDays(weekStart, -7))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-text text-sm font-medium">
            {formatDateShort(weekStart)} — {formatDateShort(weekEnd)}
          </span>
          <Button aria-label="Next week" variant="outline" size="icon" onClick={() => setWeekStart(addDays(weekStart, 7))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <Button variant="ghost" size="sm" onClick={goThisWeek}>
          This Week
        </Button>
      </div>

      {!loading && shiftsFailure ? (
        <LoadFailed what="this week's shifts" reason={shiftsFailure} reassurance="No shift has been changed." onRetry={loadData} />
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6">
        {/* Weekly Grid */}
        <div role="region" aria-label="Roster week" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {DAYS.map((dayLabel, idx) => {
            const dayDate = addDays(weekStart, idx)
            const dateStr = formatDateISO(dayDate)
            const dayShifts = shiftsByDate.get(dateStr) ?? []
            const isToday = formatDateISO(new Date()) === dateStr

            return (
              <div key={dayLabel} className="min-w-0">
                {/* Day Header */}
                <div
                  className={cn(
                    'text-center py-2 rounded-t-lg border-b',
                    isToday
                      ? 'bg-guava-red/10 border-guava-red/30'
                      : 'bg-surface border-border'
                  )}
                >
                  <p className={cn('text-xs font-bold', isToday ? 'text-guava-red-text' : 'text-text')}>
                    {dayLabel}
                  </p>
                  <p className="text-xs text-muted">{formatDateShort(dayDate)}</p>
                </div>

                {/* Shifts */}
                <div className="bg-surface border border-t-0 border-border rounded-b-lg p-1.5 min-h-30">
                  {loading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-12 rounded-lg" />
                      <Skeleton className="h-12 rounded-lg" />
                    </div>
                  ) : (
                    <>
                      {dayShifts.map((shift) => (
                        <ShiftCard key={shift._id} shift={shift} />
                      ))}
                      {dayShifts.length === 0 && (
                        <p className="text-xs text-muted text-center py-4">No shifts</p>
                      )}

                      {/* Add Shift */}
                      {isOwner && (addingDay === dateStr ? (
                        <AddShiftForm
                          date={dateStr}
                          staffList={staffList}
                          onSubmit={handleAddShift}
                          onCancel={() => setAddingDay(null)}
                        />
                      ) : (
                        <button
                          aria-label={`Add Shift on ${dayLabel} ${formatDateShort(dayDate)}`}
                          onClick={() => setAddingDay(dateStr)}
                          className="w-full flex items-center justify-center gap-1 text-xs text-muted hover:text-guava-green py-1.5 mt-1 rounded border border-dashed border-border hover:border-guava-green/30 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          Add Shift
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Staff Sidebar */}
        <div>
          <StaffSidebar staffList={staffList} summaries={summaries} loading={loading} failure={sidebarFailure} onRetry={loadData} />
        </div>
      </div>
      )}
    </AppLayout>
  )
}
