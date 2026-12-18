import { useDecision } from '@/components/ui/useDecision'
import { type FormEvent } from 'react'
import api from '@/lib/api'
import type { TeamMember } from '@/types'
import { type PendingInvitation } from '@/pages/team/teamSummary'
import { useTeamMembers } from '@/pages/team/useTeamMembers'

export function useTeamActions() {
  const decision = useDecision()
  const state = useTeamMembers()
  const {
    logout, navigate, cafes, setToast, setInviteOpen, invName, setInvName, invEmail,
    setInvEmail, invCafeIds, setInvCafeIds, invCanSpendCredits, setInvCanSpendCredits,
    setInviting, setInvitationActionId, editingMember, setEditingMember, editName, setEditName,
    editCafeIds, setEditCafeIds, editCanSpendCredits, setEditCanSpendCredits, setSavingMember,
    memberPendingRemoval, setMemberPendingRemoval, setRemovingMember, invitationPendingRevoke,
    setInvitationPendingRevoke, ownershipTarget, setOwnershipTarget, ownershipPassword,
    setOwnershipPassword, setTransferringOwnership, setLocationOpen, newCafeName,
    setNewCafeName, newCafeAddress, setNewCafeAddress, newCafeCity, setNewCafeCity,
    setAddingCafe, showToast, fetchData,
  } = state
  const openInviteDialog = () => {
    setToast(null)
    setInvName('')
    setInvEmail('')
    setInvCafeIds(cafes.length === 1 ? [cafes[0]._id] : [])
    setInvCanSpendCredits(false)
    setInviteOpen(true)
  }

  const openLocationDialog = () => {
    setNewCafeName('')
    setNewCafeAddress('')
    setNewCafeCity('')
    setLocationOpen(true)
  }

  const toggleInviteCafe = (cafeId: string) => {
    setInvCafeIds((prev) =>
      prev.includes(cafeId) ? prev.filter((id) => id !== cafeId) : [...prev, cafeId]
    )
  }

  const toggleEditCafe = (cafeId: string) => {
    setEditCafeIds((prev) =>
      prev.includes(cafeId) ? prev.filter((id) => id !== cafeId) : [...prev, cafeId]
    )
  }

  const beginEdit = (member: TeamMember) => {
    setEditingMember(member)
    setEditName(member.name)
    setEditCafeIds(member.cafeIds.map((cafe) => cafe._id))
    setEditCanSpendCredits(Boolean(member.permissions?.canSpendCredits))
  }

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault()
    const name = invName.trim()
    const email = invEmail.trim()

    if (!name || !email || invCafeIds.length === 0) {
      showToast('error', 'Name, email, and cafe access are required.')
      return
    }

    setInviting(true)
    try {
      const { data } = await api.post<{ emailSent?: boolean; deliveryMode?: string }>('/team/invite', {
        name,
        email,
        cafeIds: invCafeIds,
        canSpendCredits: invCanSpendCredits,
      })
      showToast(
        'success',
        data?.deliveryMode === 'console'
          ? `Invitation created for ${email}. Development mode: no email was sent; the link is in the server log.`
          : `Invitation sent to ${email}. Their account is created after they accept it.`
      )
      setInviteOpen(false)
      await fetchData()
    } catch (err: any) {
      const message = err?.response?.data?.message || 'Failed to add team member.'
      showToast('error', message, err?.response?.data?.code === 'SEAT_LIMIT_REACHED')
    } finally {
      setInviting(false)
    }
  }

  const handleResendInvitation = async (invitation: PendingInvitation) => {
    setInvitationActionId(invitation._id)
    try {
      await api.post(`/team/invitations/${invitation._id}/resend`)
      showToast('success', `A new invitation link was sent to ${invitation.email}.`)
      await fetchData()
    } catch (err: any) {
      const message = err?.response?.data?.message || 'Failed to resend invitation.'
      showToast('error', message, err?.response?.data?.code === 'SEAT_LIMIT_REACHED')
    } finally {
      setInvitationActionId(null)
    }
  }

  const handleRevokeInvitation = async () => {
    const invitation = invitationPendingRevoke
    if (!invitation) return
    setInvitationActionId(invitation._id)
    try {
      await api.delete(`/team/invitations/${invitation._id}`)
      showToast('success', `Invitation for ${invitation.email} was revoked.`)
      setInvitationPendingRevoke(null)
      await fetchData()
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to revoke invitation.')
    } finally {
      setInvitationActionId(null)
    }
  }

  const handleSaveMember = async () => {
    if (!editingMember) return
    const name = editName.trim()

    if (!name || editCafeIds.length === 0) {
      showToast('error', 'Member name and cafe access are required.')
      return
    }

    setSavingMember(true)
    try {
      await api.patch(`/team/${editingMember._id}`, {
        name,
        cafeIds: editCafeIds,
        canSpendCredits: editCanSpendCredits,
      })
      showToast('success', `${name} was updated.`)
      setEditingMember(null)
      await fetchData()
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to update member.')
    } finally {
      setSavingMember(false)
    }
  }

  const handleRemove = async () => {
    if (!memberPendingRemoval) return

    const removedName = memberPendingRemoval.name
    setRemovingMember(true)
    try {
      await api.delete(`/team/${memberPendingRemoval._id}`)
      showToast('success', `${removedName} has been removed.`)
      setMemberPendingRemoval(null)
      await fetchData()
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to remove member.')
    } finally {
      setRemovingMember(false)
    }
  }

  const handleAddCafe = async (e: FormEvent) => {
    e.preventDefault()
    const name = newCafeName.trim()

    if (name.length < 2 || name.length > 120) {
      showToast('error', 'Cafe name must be between 2 and 120 characters.')
      return
    }

    setAddingCafe(true)
    try {
      await api.post('/team/add-cafe', {
        name,
        address: newCafeAddress.trim(),
        city: newCafeCity.trim(),
      })
      showToast('success', `${name} was added.`)
      setLocationOpen(false)
      await fetchData()
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to add cafe.')
    } finally {
      setAddingCafe(false)
    }
  }

  // Closing a dialog with the X or Cancel discarded typed work silently. These
  // guards only fire when something has actually been entered.
  const confirmDiscard = () => decision.ask({
    art: 'apron', title: 'Discard changes?', message: 'Your unsaved details will be lost.',
    cancel: 'Keep editing', accept: 'Discard changes', destructive: true,
  })

  const closeInviteDialog = async () => {
    const dirty = Boolean(invName.trim() || invEmail.trim() || invCanSpendCredits)
    if (!dirty || await confirmDiscard()) setInviteOpen(false)
  }

  const closeEditDialog = async () => {
    const dirty = Boolean(
      editingMember &&
        (editName !== editingMember.name ||
          editCanSpendCredits !== Boolean(editingMember.permissions?.canSpendCredits) ||
          editCafeIds.length !== editingMember.cafeIds.length ||
          editCafeIds.some((id) => !editingMember.cafeIds.some((cafe) => cafe._id === id)))
    )
    if (!dirty || await confirmDiscard()) setEditingMember(null)
  }

  const closeLocationDialog = async () => {
    const dirty = Boolean(newCafeName.trim() || newCafeAddress.trim() || newCafeCity.trim())
    if (!dirty || await confirmDiscard()) setLocationOpen(false)
  }

  const beginOwnershipTransfer = (member: TeamMember) => {
    setOwnershipTarget(member)
    setOwnershipPassword('')
  }

  const handleOwnershipTransfer = async () => {
    if (!ownershipTarget || !ownershipPassword) return
    setTransferringOwnership(true)
    try {
      await api.post('/team/transfer-ownership', {
        userId: ownershipTarget._id,
        currentPassword: ownershipPassword,
      })
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to transfer ownership.')
      setTransferringOwnership(false)
      return
    }

    // Past this line the transfer is committed and cannot be undone from the
    // portal — only the new owner can transfer it back. A failure in sign-out
    // must never be reported as "Failed to transfer ownership": the former owner
    // would retry with a password that no longer belongs to an owner.
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      window.location.assign('/login')
    }
  }

  return {
    decision,
    ...state, openInviteDialog, openLocationDialog, toggleInviteCafe, toggleEditCafe, beginEdit,
    handleInvite, handleResendInvitation, handleRevokeInvitation, handleSaveMember,
    handleRemove, handleAddCafe, closeInviteDialog, closeEditDialog, closeLocationDialog,
    beginOwnershipTransfer, handleOwnershipTransfer,
  } as const
}
