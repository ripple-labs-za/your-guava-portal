import { Archive, Crown, Store, Trash2 } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { type useTeamActions } from '@/pages/team/useTeamActions'
import { Dialog } from '@/pages/team/TeamDialog'

export function TeamConfirmations({ model }: { model: ReturnType<typeof useTeamActions> }) {
  const {
    cafePendingArchive, setCafePendingArchive, archivingCafe, locationUsage, invitationActionId,
    memberPendingRemoval, setMemberPendingRemoval, removingMember, invitationPendingRevoke,
    setInvitationPendingRevoke, ownershipTarget, setOwnershipTarget, ownershipPassword,
    setOwnershipPassword, transferringOwnership, locationOpen, newCafeName, setNewCafeName,
    newCafeAddress, setNewCafeAddress, newCafeCity, setNewCafeCity, addingCafe,
    handleArchiveCafe, locationPlan, locationLimitReached, handleRevokeInvitation, handleRemove,
    handleAddCafe, closeLocationDialog, handleOwnershipTransfer,
  } = model
  return (
    <>
      <Dialog
        open={Boolean(memberPendingRemoval)}
        art="remove"
        title="Remove team member"
        description={memberPendingRemoval?.email}
        onClose={() => {
          if (!removingMember) setMemberPendingRemoval(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setMemberPendingRemoval(null)}
              disabled={removingMember}
            >
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleRemove} disabled={removingMember}>
              <Trash2 className="h-4 w-4" />
              {removingMember ? 'Removing...' : 'Remove member'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-muted">
          Remove <span className="font-medium text-text">{memberPendingRemoval?.name}</span> from your organisation?
          They will lose access to assigned cafe data.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(invitationPendingRevoke)}
        art="remove"
        title="Revoke invitation"
        description={invitationPendingRevoke?.email}
        onClose={() => {
          if (!invitationActionId) setInvitationPendingRevoke(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setInvitationPendingRevoke(null)}
              disabled={Boolean(invitationActionId)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRevokeInvitation}
              disabled={Boolean(invitationActionId)}
            >
              {invitationActionId ? 'Revoking...' : 'Revoke invitation'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-muted">
          This link will stop working immediately. The reserved seat will be released.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(ownershipTarget)}
        title="Transfer account ownership"
        description={ownershipTarget?.email}
        onClose={() => {
          if (!transferringOwnership) setOwnershipTarget(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOwnershipTarget(null)}
              disabled={transferringOwnership}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleOwnershipTransfer}
              disabled={transferringOwnership || !ownershipPassword}
            >
              <Crown className="h-4 w-4" />
              {transferringOwnership ? 'Transferring...' : 'Transfer ownership'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm leading-6 text-muted">
            <span className="font-medium text-text">{ownershipTarget?.name}</span> will become
            the sole owner. You will become a manager, and both users will be signed out.
          </p>
          <div className="space-y-2">
            <Label htmlFor="ownership-password">Confirm your current password</Label>
            <Input
              id="ownership-password"
              type="password"
              value={ownershipPassword}
              onChange={(event) => setOwnershipPassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(cafePendingArchive)}
        art="shop"
        title="Archive location"
        description={cafePendingArchive?.name}
        onClose={() => {
          if (!archivingCafe) setCafePendingArchive(null)
        }}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setCafePendingArchive(null)} disabled={archivingCafe}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleArchiveCafe} disabled={archivingCafe}>
              <Archive className="h-4 w-4" />
              {archivingCafe ? 'Archiving...' : 'Archive location'}
            </Button>
          </>
        }
      >
        <div className="space-y-2 text-sm leading-5 text-muted">
          <p className="text-text">Managers lose access and the café leaves the location switcher.</p>
          <p>Sales history and forecasts are kept. Archiving frees one location on your plan.</p>
          <p>You can restore it later if your plan has room.</p>
        </div>
      </Dialog>

      <Dialog
        open={locationOpen}
        art="shop"
        title="Add location"
        description="New locations count toward your plan allowance."
        onClose={closeLocationDialog}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeLocationDialog}>
              Cancel
            </Button>
            <Button type="submit" form="add-location-form" disabled={addingCafe || locationLimitReached}>
              <Store className="h-4 w-4" />
              {addingCafe ? 'Adding...' : 'Add location'}
            </Button>
          </>
        }
      >
        {/* A location is metered from the moment it exists; it can be archived
            later (BE-02-T08), but say the price before it is paid. */}
        <div className="mb-4 rounded-lg border border-border bg-sheet px-3 py-3">
          <p className="text-sm text-text">
            {locationUsage
              ? `This uses 1 of your ${locationUsage.included} ${locationPlan ?? ''} locations — ${locationUsage.used} of ${locationUsage.included} are in use now.`.replace(
                  /\s+/g,
                  ' '
                )
              : 'This uses one of the locations your plan allows.'}
          </p>
          <p className="mt-1 text-xs text-muted">
            You can archive a location later from the Locations card. Archived locations keep their data and stop counting toward your plan.
          </p>
        </div>
        <form id="add-location-form" onSubmit={handleAddCafe} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cafe-name">Cafe name</Label>
            <Input
              id="cafe-name"
              placeholder="e.g. Blouberg Coffee"
              value={newCafeName}
              onChange={(e) => setNewCafeName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cafe-address">Address</Label>
            <Input
              id="cafe-address"
              placeholder="123 Main Street"
              value={newCafeAddress}
              onChange={(e) => setNewCafeAddress(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cafe-city">City</Label>
            <Input
              id="cafe-city"
              placeholder="Cape Town"
              value={newCafeCity}
              onChange={(e) => setNewCafeCity(e.target.value)}
            />
          </div>
        </form>
      </Dialog>
    </>
  )
}
