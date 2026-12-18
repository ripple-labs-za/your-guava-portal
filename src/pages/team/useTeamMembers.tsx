import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import type { TeamMember, CafeBasic } from '@/types'
import { type ToastState, type SeatSummary, type LocationUsage, type AccountUsageResponse, type PendingInvitation } from '@/pages/team/teamSummary'

export function useTeamMembers() {
  const { isOwner, logout, user } = useAuth()
  const navigate = useNavigate()

  const [members, setMembers] = useState<TeamMember[]>([])
  const [invitations, setInvitations] = useState<PendingInvitation[]>([])
  const [cafes, setCafes] = useState<CafeBasic[]>([])
  const [archivedCafes, setArchivedCafes] = useState<CafeBasic[]>([])
  const [cafePendingArchive, setCafePendingArchive] = useState<CafeBasic | null>(null)
  const [archivingCafe, setArchivingCafe] = useState(false)
  const [restoringCafeId, setRestoringCafeId] = useState<string | null>(null)
  const [seats, setSeats] = useState<SeatSummary | null>(null)
  const [locationUsage, setLocationUsage] = useState<LocationUsage | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [toast, setToast] = useState<ToastState>(null)
  const toastTimerRef = useRef<number | null>(null)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [invName, setInvName] = useState('')
  const [invEmail, setInvEmail] = useState('')
  const [invCafeIds, setInvCafeIds] = useState<string[]>([])
  const [invCanSpendCredits, setInvCanSpendCredits] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [invitationActionId, setInvitationActionId] = useState<string | null>(null)

  const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
  const [editName, setEditName] = useState('')
  const [editCafeIds, setEditCafeIds] = useState<string[]>([])
  const [editCanSpendCredits, setEditCanSpendCredits] = useState(false)
  const [savingMember, setSavingMember] = useState(false)
  const [memberPendingRemoval, setMemberPendingRemoval] = useState<TeamMember | null>(null)
  const [removingMember, setRemovingMember] = useState(false)
  const [invitationPendingRevoke, setInvitationPendingRevoke] =
    useState<PendingInvitation | null>(null)
  const [ownershipTarget, setOwnershipTarget] = useState<TeamMember | null>(null)
  const [ownershipPassword, setOwnershipPassword] = useState('')
  const [transferringOwnership, setTransferringOwnership] = useState(false)

  const [locationOpen, setLocationOpen] = useState(false)
  const [newCafeName, setNewCafeName] = useState('')
  const [newCafeAddress, setNewCafeAddress] = useState('')
  const [newCafeCity, setNewCafeCity] = useState('')
  const [addingCafe, setAddingCafe] = useState(false)

  const showToast = useCallback((type: 'success' | 'error', message: string, seatLimit = false, billingRequired = false) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    setToast({ type, message, seatLimit, billingRequired })
    // An actionable refusal stays available while the owner chooses a way out.
    toastTimerRef.current = seatLimit || billingRequired ? null : window.setTimeout(() => setToast(null), 4000)
  }, [])

  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
  }, [])

  const fetchData = useCallback(async () => {
    try {
      const [teamRes, cafeRes] = await Promise.all([
        api.get<{ success: boolean; members: TeamMember[]; invitations?: PendingInvitation[]; seats?: SeatSummary }>('/team'),
        api.get<{ success: boolean; cafes: CafeBasic[] }>('/cafe/list', { params: { includeArchived: 'true' } }),
      ])
      setMembers(teamRes.data.members || [])
      setInvitations(teamRes.data.invitations || [])
      setSeats(teamRes.data.seats || null)
      const all = cafeRes.data.cafes || []
      setCafes(all.filter((cafe) => !cafe.archivedAt))
      setArchivedCafes(all.filter((cafe) => Boolean(cafe.archivedAt)))
      setLoadError(false)
    } catch {
      // Leaving the empty state up after a failed fetch told the owner their
      // organisation had no members, no locations and no seats — and the toast
      // that said otherwise disappeared four seconds later.
      setLoadError(true)
      showToast('error', 'Failed to load team data.')
    } finally {
      setLoading(false)
    }

    // Location capacity lives on /account, which this page never asked for —
    // so Add location had no idea whether the plan had room. Best-effort: the
    // page still works without it.
    try {
      const { data } = await api.get<{ success: boolean; account: AccountUsageResponse }>('/account')
      const locations = data.account?.usage?.locations
      setLocationUsage(
        locations
          ? {
              used: locations.used,
              included: locations.included,
              plan: data.account?.organization?.plan,
            }
          : null
      )
    } catch {
      setLocationUsage(null)
    }
  }, [showToast])

  useEffect(() => {
    if (isOwner) void fetchData()
    else setLoading(false)
  }, [isOwner, fetchData])

  const sortedMembers = [...members].sort((a, b) => {
    if (a.role !== b.role) return a.role === 'owner' ? -1 : 1
    return a.name.localeCompare(b.name)
  })
  const managerCount = members.filter((member) => member.role === 'manager').length
  const seatLimitReached = Boolean(seats && seats.remaining <= 0)
  const seatValue = seats ? `${seats.used}/${seats.included}` : String(members.length)
  const seatSub = seats
    ? seatLimitReached
      ? `${seats.plan} plan is full`
      : `${seats.remaining} available on ${seats.plan}`
    : 'Seat usage'

  const handleArchiveCafe = async () => {
    if (!cafePendingArchive) return
    const target = cafePendingArchive
    setArchivingCafe(true)
    try {
      await api.post(`/team/cafes/${target._id}/archive`)
      showToast('success', `${target.name} is archived. Its history is kept and it no longer counts toward your plan.`)
      setCafePendingArchive(null)
      // This tab may be showing the archived cafe; reloading lets the server choose the cafe it opens now (BE-02-T04).
      if (target._id === user?.activeCafeId) {
        window.location.reload()
        return
      }
      await fetchData()
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Could not archive this location.')
    } finally {
      setArchivingCafe(false)
    }
  }

  const handleRestoreCafe = async (cafe: CafeBasic) => {
    setRestoringCafeId(cafe._id)
    try {
      await api.post(`/team/cafes/${cafe._id}/restore`)
      showToast('success', `${cafe.name} is active again. Give managers access to it from their member settings.`)
      await fetchData()
    } catch (err: any) {
      const billingRequired = err?.response?.status === 402 && readApiError(err).code === 'BILLING_REQUIRED'
      showToast('error', billingRequired
        ? 'Your billing period has ended. Renew your plan in Billing to restore this location. It is still archived.'
        : err?.response?.data?.message || 'Could not restore this location.', false, billingRequired)
    } finally {
      setRestoringCafeId(null)
    }
  }

  // Locations are a metered, plan-capped resource. Archiving (BE-02-T08) frees a slot and keeps the data, but the allowance
  // still has to be visible before the owner spends one — not discovered as a 402 after they have typed the whole form.
  const locationPlan = locationUsage?.plan || seats?.plan
  const locationRemaining = locationUsage ? Math.max(0, locationUsage.included - locationUsage.used) : null
  const locationLimitReached = locationRemaining !== null && locationRemaining <= 0
  const locationValue = locationUsage
    ? `${locationUsage.used}/${locationUsage.included}`
    : String(cafes.length)
  const locationSub = locationUsage
    ? locationLimitReached
      ? `${locationPlan ?? 'Current'} plan is full`
      : `${locationRemaining} available on ${locationPlan ?? 'your plan'}`
    : cafes.length === 1
      ? cafes[0].name
      : 'Cafe branches'

  return {
    isOwner, logout, navigate, members, invitations, cafes, archivedCafes, cafePendingArchive,
    setCafePendingArchive, archivingCafe, restoringCafeId, seats, locationUsage, loading,
    loadError, toast, setToast, inviteOpen, setInviteOpen, invName, setInvName, invEmail,
    setInvEmail, invCafeIds, setInvCafeIds, invCanSpendCredits, setInvCanSpendCredits, inviting,
    setInviting, invitationActionId, setInvitationActionId, editingMember, setEditingMember,
    editName, setEditName, editCafeIds, setEditCafeIds, editCanSpendCredits,
    setEditCanSpendCredits, savingMember, setSavingMember, memberPendingRemoval,
    setMemberPendingRemoval, removingMember, setRemovingMember, invitationPendingRevoke,
    setInvitationPendingRevoke, ownershipTarget, setOwnershipTarget, ownershipPassword,
    setOwnershipPassword, transferringOwnership, setTransferringOwnership, locationOpen,
    setLocationOpen, newCafeName, setNewCafeName, newCafeAddress, setNewCafeAddress,
    newCafeCity, setNewCafeCity, addingCafe, setAddingCafe, showToast, fetchData, sortedMembers,
    managerCount, seatLimitReached, seatValue, seatSub, handleArchiveCafe, handleRestoreCafe,
    locationPlan, locationLimitReached, locationValue, locationSub,
  } as const
}
