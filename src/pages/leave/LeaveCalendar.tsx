import { useState, useEffect, useMemo } from 'react'
import { ChevronLeft, ChevronRight } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadFailed, loadFailureReason } from '@/components/ui/load-failed'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { getLocalMonthBounds, toLocalDateOnly } from '@/lib/date'
import type { LeaveCalendarDay } from '@/types'
import { LEAVE_TYPE_COLORS, LEAVE_TYPES, CALENDAR_CELL_ENTRIES } from '@/pages/leave/leaveRules'

// ── Calendar View ────────────────────────────────────────────────────────────

export function LeaveCalendar() {
  const [currentMonth, setCurrentMonth] = useState(() => new Date())
  const [calendarDays, setCalendarDays] = useState<LeaveCalendarDay[]>([])
  const [calendarFailure, setCalendarFailure] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [loading, setLoading] = useState(true)

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()

  // Without a per-run controller, clicking the month chevrons faster than the
  // API answers commits whichever response resolves last -- so the grid can show
  // one month's header over a different month's entries, with nothing to say so.
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    const { startDate, endDate } = getLocalMonthBounds(new Date(year, month, 1, 12))
    api
      .get<{ calendar: LeaveCalendarDay[] }>(
        `/leave/calendar?startDate=${startDate}&endDate=${endDate}`,
        { signal: controller.signal }
      )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setCalendarDays(data.calendar || [])
          setCalendarFailure(null)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCalendarDays([])
          setCalendarFailure(loadFailureReason(error))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [year, month, reloadToken])

  const calendarMap = useMemo(() => {
    const map = new Map<string, LeaveCalendarDay>()
    calendarDays.forEach((d) => map.set(d.date, d))
    return map
  }, [calendarDays])

  // Build calendar grid
  const firstDayOfMonth = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1 // Mon=0
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7

  function prevMonth() {
    setCurrentMonth(new Date(year, month - 1, 1))
  }
  function nextMonth() {
    setCurrentMonth(new Date(year, month + 1, 1))
  }

  const monthLabel = currentMonth.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Leave Calendar</CardTitle>
          <div className="flex items-center gap-2">
            <Button aria-label="Previous month" variant="ghost" size="icon" className="h-7 w-7" onClick={prevMonth}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-text text-xs font-medium min-w-30 text-center">{monthLabel}</span>
            <Button aria-label="Next month" variant="ghost" size="icon" className="h-7 w-7" onClick={nextMonth}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-75 rounded-lg" />
        ) : calendarFailure ? (
          <LoadFailed compact what="the leave calendar" reason={calendarFailure} reassurance="Booked leave is unchanged." onRetry={() => setReloadToken((token) => token + 1)} />
        ) : (
          <>
            {/* Header */}
            <div className="grid grid-cols-7 mb-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="text-center text-xs text-muted py-1">
                  {d}
                </div>
              ))}
            </div>
            {/* Days */}
            <div className="grid grid-cols-7">
              {Array.from({ length: totalCells }).map((_, idx) => {
                const dayNum = idx - startOffset + 1
                const isValid = dayNum >= 1 && dayNum <= daysInMonth
                if (!isValid) {
                  return <div key={idx} className="h-16 border border-surface" />
                }
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                const calDay = calendarMap.get(dateStr)
                const isToday = dateStr === toLocalDateOnly(new Date())

                return (
                  <div
                    key={idx}
                    className={cn(
                      'h-16 border border-border p-1 overflow-hidden',
                      isToday && 'bg-guava-red/5 border-guava-red/20'
                    )}
                  >
                    <p className={cn('text-xs mb-0.5', isToday ? 'text-guava-red-text font-bold' : 'text-muted')}>
                      {dayNum}
                    </p>
                    {/* The cell is a fixed height with overflow-hidden, so the
                        busiest day -- the one worth noticing -- used to look the
                        calmest. Show what fits and account for the rest. */}
                    {calDay?.staff.slice(0, CALENDAR_CELL_ENTRIES).map((s, i) => (
                      <div
                        key={i}
                        className="text-[8px] rounded px-0.5 py-px mb-px truncate"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${LEAVE_TYPE_COLORS[s.type] ?? 'var(--color-muted)'} 12%, transparent)`,
                          color: LEAVE_TYPE_COLORS[s.type] ?? 'var(--color-muted)',
                        }}
                      >
                        {s.name}
                      </div>
                    ))}
                    {calDay && calDay.staff.length > CALENDAR_CELL_ENTRIES && (
                      <p
                        className="text-[8px] font-medium text-guava-yellow px-0.5"
                        title={calDay.staff
                          .slice(CALENDAR_CELL_ENTRIES)
                          .map((s) => `${s.name} (${s.type})`)
                          .join(', ')}
                      >
                        +{calDay.staff.length - CALENDAR_CELL_ENTRIES} more
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
            {/* Legend */}
            <div className="flex items-center gap-4 mt-3">
              {LEAVE_TYPES.map((t) => (
                <div key={t} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: LEAVE_TYPE_COLORS[t] }} />
                  <span className="text-xs text-muted capitalize">{t}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
