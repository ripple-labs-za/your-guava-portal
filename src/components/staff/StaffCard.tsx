import { useState } from 'react'
import { Edit3, UserX, Phone, Mail, Calendar, DollarSign } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { formatZARCents } from '@/lib/money'
import type { StaffMember, LeaveBalanceData } from '@/types'
import { AdjustLeaveForm, type LeaveAdjustment } from '@/components/staff/AdjustLeaveForm'
import { LeaveBar } from '@/components/staff/LeaveBar'
import { formatDate } from '@/components/staff/staffText'
import { ROLE_COLORS, FALLBACK_ROLE_COLOR } from '@/components/staff/roleColors'
import { payRate } from '@/components/staff/staffForm'
import { EditStaffForm } from '@/components/staff/EditStaffForm'

export function StaffCard({
  staff,
  balance,
  canManage,
  onEdit,
  onDeactivate,
  onAdjustLeave,
}: {
  staff: StaffMember
  balance?: LeaveBalanceData
  canManage: boolean
  onEdit: (id: string, data: Partial<StaffMember>) => Promise<void>
  onDeactivate: (staff: StaffMember) => void
  onAdjustLeave: (staffId: string, data: LeaveAdjustment) => Promise<string | undefined>
}) {
  const [editing, setEditing] = useState(false)
  const [adjusting, setAdjusting] = useState(false)

  async function handleSave(id: string, data: Partial<StaffMember>) {
    await onEdit(id, data)
    setEditing(false)
  }

  const roleColor = ROLE_COLORS[staff.role] ?? FALLBACK_ROLE_COLOR
  const rate = payRate(staff)

  return (
    <Card className={cn(!staff.isActive && 'opacity-50')}>
      <CardContent className="pt-5 pb-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-text text-sm font-semibold">{staff.name}</h3>
              <Badge
                variant="secondary"
                className="text-xs"
                style={{ color: roleColor, backgroundColor: `${roleColor}18` }}
              >
                {staff.role}
              </Badge>
              {!staff.isActive && <Badge variant="destructive" className="text-xs">Inactive</Badge>}
            </div>
          </div>
          {/* POST/PUT/DELETE /staff are all ownerOnly. Showing a manager these
              controls meant every click produced a 403 that was thrown away. */}
          <div className="flex items-center gap-1 shrink-0">
            {canManage && staff.isActive && (
              <>
                <Button
                  aria-label={`Edit ${staff.name}`}
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setEditing(!editing)}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  aria-label={`Deactivate ${staff.name}`}
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-guava-red-text hover:text-guava-red-text"
                  onClick={() => onDeactivate(staff)}
                >
                  <UserX className="w-3.5 h-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs mb-3">
          {staff.phone && (
            <div className="flex items-center gap-1.5 text-muted">
              <Phone className="w-3 h-3" />
              <span>{staff.phone}</span>
            </div>
          )}
          {staff.email && (
            <div className="flex items-center gap-1.5 text-muted">
              <Mail className="w-3 h-3" />
              <span className="truncate">{staff.email}</span>
            </div>
          )}
          {rate !== null && (
            <div className="flex items-center gap-1.5 text-muted">
              <DollarSign className="w-3 h-3" />
              <span>{formatZARCents(rate)}/hr</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-muted">
            <Calendar className="w-3 h-3" />
            <span>{formatDate(staff.startDate)}</span>
          </div>
        </div>

        {/* Leave Balances */}
        {balance && (
          <>
            <Separator className="mb-3" />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted uppercase tracking-wider font-medium">Leave Balances</p>
                {canManage && (
                  <Button
                    aria-label={`Adjust leave for ${staff.name}`}
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => setAdjusting(!adjusting)}
                  >
                    Adjust
                  </Button>
                )}
              </div>
              <LeaveBar label="Annual" used={balance.annual.used} total={balance.annual.total} color="var(--color-guava-green)" cycleEnd={balance.annual.cycleEnd} />
              <LeaveBar label="Sick" used={balance.sick.used} total={balance.sick.total} color="var(--color-info)" cycleEnd={balance.sick.cycleEnd} />
              <LeaveBar label="Family" used={balance.family.used} total={balance.family.total} color="var(--color-guava-yellow)" cycleEnd={balance.family.cycleEnd} />
            </div>
            {adjusting && (
              <AdjustLeaveForm
                staff={staff}
                balance={balance}
                onSave={async (id, data) => {
                  const warning = await onAdjustLeave(id, data)
                  if (!warning) setAdjusting(false) // a warning keeps the form open to be read
                  return warning
                }}
                onCancel={() => setAdjusting(false)}
              />
            )}
          </>
        )}

        {/* Edit Form */}
        {editing && (
          <EditStaffForm staff={staff} onSave={handleSave} onCancel={() => setEditing(false)} />
        )}
      </CardContent>
    </Card>
  )
}
