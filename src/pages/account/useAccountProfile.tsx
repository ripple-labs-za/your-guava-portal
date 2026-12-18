import { type FormEvent } from 'react'
import api from '@/lib/api'
import type { Account } from '@/types'
import { type PasswordField, type AccountSettingsSection } from '@/pages/account/accountModel'
import { useAccountData } from '@/pages/account/useAccountData'

export function useAccountProfile(props: { section?: AccountSettingsSection }) {
  const state = useAccountData(props)
  const {
    user, isOwner, logout, updateCurrentUser, account, setAccount, profileName, setProfileName,
    organizationName, setOrganizationName, billingEmail, setBillingEmail, setProfileState,
    setProfileError, setIsEditingProfile, currentPassword, setCurrentPassword, newPassword,
    setNewPassword, confirmPassword, setConfirmPassword, setPasswordState, setPasswordError,
    setInvalidPasswordFields, showNotice,
  } = state
  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault()
    setProfileState('saving')
    setProfileError(undefined)
    try {
      const profilePayload = isOwner
        ? { name: profileName, organizationName, billingEmail }
        : { name: profileName }
      const { data } = await api.patch<{ success: boolean; account: Account }>('/account/profile', profilePayload)
      setAccount(data.account)
      updateCurrentUser?.(data.account.user)
      setProfileState('success')
      setIsEditingProfile(false)
      setTimeout(() => setProfileState('idle'), 3000)
    } catch (err: unknown) {
      // The owner-only fields here (organisation name, billing email) are the
      // ones the backend has rules about. Swallowing its message left "Failed to
      // save account details." as the only clue across four inputs.
      setProfileError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message || undefined
      )
      setProfileState('error')
    }
  }

  const handleProfileCancel = () => {
    if (account) {
      setProfileName(account.user.name)
      setOrganizationName(account.organization.name)
      setBillingEmail(account.organization.billingEmail || account.user.email)
    } else {
      setProfileName(user?.name ?? '')
      setOrganizationName('')
      setBillingEmail(user?.email ?? '')
    }
    setProfileState('idle')
    setProfileError(undefined)
    setIsEditingProfile(false)
  }

  const handlePasswordSave = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordError(undefined)

    // Each rule names the fields it is about, so the message in the alert and
    // the aria-invalid marking on the inputs agree with each other.
    const failPassword = (message: string, fields: PasswordField[]) => {
      setPasswordError(message)
      setInvalidPasswordFields(new Set(fields))
      setPasswordState('error')
    }

    const missing: PasswordField[] = [
      ...(currentPassword ? [] : (['current'] as PasswordField[])),
      ...(newPassword ? [] : (['new'] as PasswordField[])),
      ...(confirmPassword ? [] : (['confirm'] as PasswordField[])),
    ]
    if (missing.length > 0) {
      failPassword('Current password, new password, and confirmation are required.', missing)
      return
    }

    if (newPassword.length < 8) {
      failPassword('New password must be at least 8 characters.', ['new'])
      return
    }

    if (newPassword !== confirmPassword) {
      failPassword('New password and confirmation do not match.', ['new', 'confirm'])
      return
    }

    setPasswordState('saving')
    setInvalidPasswordFields(new Set())
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordState('success')
      showNotice('success', 'Password changed. Please sign in again.')
      await logout()
    } catch (err: any) {
      // Only the current password can be rejected server-side here.
      failPassword(err?.response?.data?.message || 'Failed to change password.', ['current'])
    }
  }

  const displayName = account?.user.name || user?.name || ''
  const displayEmail = account?.user.email || user?.email || ''
  const displayOrgName = account?.organization.name || ''
  const displayBillingEmail = account?.organization.billingEmail || displayEmail

  // A refused checkout in the owner's words (BE-13-T02 copy): a coded refusal says what happened and how to fix it, never
  // the operator's configuration sentence; grace keeps its own read-only message (BE-07-T03).

  return {
    ...state, handleProfileSave, handleProfileCancel, handlePasswordSave, displayName,
    displayEmail, displayOrgName, displayBillingEmail,
  } as const
}
