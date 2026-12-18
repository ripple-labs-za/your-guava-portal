import { CheckCircle, KeyRound, Pencil, User as UserIcon } from '@/components/ui/glyphs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { type useCheckout } from '@/pages/account/useCheckout'
import { StatusBanner, ReadOnlyField } from '@/pages/account/AccountFields'
import { PASSWORD_MESSAGE_ID } from '@/pages/account/accountModel'

export function ProfileSettings({ model }: { model: ReturnType<typeof useCheckout> }) {
  const {
    isOwner, account, profileName, setProfileName, organizationName, setOrganizationName,
    billingEmail, setBillingEmail, profileState, profileError, isEditingProfile,
    setIsEditingProfile, currentPassword, setCurrentPassword, newPassword, setNewPassword,
    confirmPassword, setConfirmPassword, passwordState, passwordError, invalidPasswordFields,
    handleProfileSave, handleProfileCancel, handlePasswordSave, displayName, displayEmail,
    displayOrgName, displayBillingEmail, showAccountSection,
  } = model
  return (
    <>
      {showAccountSection && <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-guava-red-text" />
                <CardTitle>Account Details</CardTitle>
              </div>
              <CardDescription className="mt-1">
                {isOwner
                  ? 'Your profile and billing contact.'
                  : 'Manage your profile. Organisation billing is managed by the account owner.'}
              </CardDescription>
            </div>
            {!isEditingProfile && (
              <Button
                type="button"
                variant="outline"
                className="settings-profile-edit"
                size="sm"
                onClick={() => setIsEditingProfile(true)}
                disabled={!account}
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditingProfile ? (
            <form onSubmit={handleProfileSave} className="space-y-4 max-w-3xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full Name</Label>
                  <Input id="profile-name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-email">Email Address</Label>
                  <Input id="profile-email" value={displayEmail} readOnly className="opacity-60 cursor-default" />
                </div>
              </div>
              {isOwner && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="organization-name">Organisation Name</Label>
                    <Input id="organization-name" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="billing-email">Billing Email</Label>
                    <Input id="billing-email" type="email" value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} />
                    <p className="text-xs text-muted-foreground">Checkout and receipts go to this address.</p>
                  </div>
                </div>
              )}
              <StatusBanner state={profileState} errorMessage={profileError || 'Failed to save account details.'} />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={profileState === 'saving'}>
                  <CheckCircle className="w-3.5 h-3.5" />
                  {profileState === 'saving' ? 'Saving...' : 'Save Account'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleProfileCancel}
                  disabled={profileState === 'saving'}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-5 max-w-3xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                <ReadOnlyField label="Full Name" value={displayName} />
                <ReadOnlyField label="Email Address" value={displayEmail} />
                <ReadOnlyField label="Organisation Name" value={displayOrgName} />
                {isOwner && <ReadOnlyField label="Billing Email" value={displayBillingEmail} />}
              </div>
              <StatusBanner state={profileState} errorMessage={profileError || 'Failed to save account details.'} />
            </div>
          )}
        </CardContent>
      </Card>}

      {showAccountSection && <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-guava-red-text" />
            <CardTitle>Password</CardTitle>
          </div>
          <CardDescription className="mt-1">
            Change your password and sign in again with the new one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSave} className="space-y-4 max-w-3xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  aria-invalid={invalidPasswordFields.has('current') || undefined}
                  aria-describedby={passwordState === 'error' ? PASSWORD_MESSAGE_ID : undefined}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  aria-invalid={invalidPasswordFields.has('new') || undefined}
                  aria-describedby={passwordState === 'error' ? PASSWORD_MESSAGE_ID : undefined}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  aria-invalid={invalidPasswordFields.has('confirm') || undefined}
                  aria-describedby={passwordState === 'error' ? PASSWORD_MESSAGE_ID : undefined}
                />
              </div>
            </div>
            <StatusBanner
              state={passwordState}
              messageId={PASSWORD_MESSAGE_ID}
              successMessage="Password changed."
              errorMessage={passwordError || 'Failed to change password.'}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={passwordState === 'saving'}>
                <KeyRound className="w-3.5 h-3.5" />
                {passwordState === 'saving' ? 'Changing...' : 'Change Password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>}
    </>
  )
}
