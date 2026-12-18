import { UserPlus } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { type useTeamActions } from '@/pages/team/useTeamActions'
import { Toast } from '@/pages/team/teamSummary'
import { Dialog, CafeAccessPicker } from '@/pages/team/TeamDialog'

export function MemberForms({ model }: { model: ReturnType<typeof useTeamActions> }) {
  const {
    cafes, toast, inviteOpen, setInviteOpen, invName, setInvName, invEmail, setInvEmail,
    invCafeIds, invCanSpendCredits, setInvCanSpendCredits, inviting, editingMember, editName,
    setEditName, editCafeIds, editCanSpendCredits, setEditCanSpendCredits, savingMember,
    seatLimitReached, toggleInviteCafe, toggleEditCafe, handleInvite, handleSaveMember,
    closeInviteDialog, closeEditDialog,
  } = model
  return (
    <>
      <Dialog
        open={inviteOpen}
        title="Add team member"
        description="Managers sign in with their own account and see assigned cafe data."
        onClose={closeInviteDialog}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeInviteDialog}>
              Cancel
            </Button>
            <Button type="submit" form="invite-member-form" disabled={inviting || seatLimitReached || cafes.length === 0}>
              <UserPlus className="h-4 w-4" />
              {inviting ? 'Adding...' : 'Add member'}
            </Button>
          </>
        }
      >
        <form id="invite-member-form" onSubmit={handleInvite} className="space-y-5">
          {toast?.seatLimit && <Toast toast={toast} onReviewMembers={() => {
            setInviteOpen(false)
            window.requestAnimationFrame(() => document.getElementById('team-members')?.focus())
          }} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="inv-name">Name</Label>
              <Input
                id="inv-name"
                placeholder="Team member name"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-email">Email</Label>
              <Input
                id="inv-email"
                type="email"
                placeholder="member@example.com"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted">
            We email a single-use link. The manager chooses their password before an account is created.
          </p>
          {/* A bare <Label> above a grid of checkboxes is not a group name — a
              screen reader announced the cafe names with no hint that these are
              the access decision the dialog exists to make. */}
          <div className="space-y-2" role="group" aria-labelledby="invite-cafes-label">
            <Label id="invite-cafes-label">Assigned cafes</Label>
            <CafeAccessPicker cafes={cafes} selectedIds={invCafeIds} onToggle={toggleInviteCafe} />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-sheet p-3">
            <input
              type="checkbox"
              checked={invCanSpendCredits}
              onChange={(event) => setInvCanSpendCredits(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-rule bg-sheet text-guava-red-text"
            />
            <span>
              <span className="block text-sm font-medium text-text">Allow Guava Credit spending</span>
              <span className="mt-1 block text-xs leading-5 text-muted">
                This manager may run AI and other metered tools for assigned cafes.
              </span>
            </span>
          </label>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(editingMember)}
        title="Edit member"
        description={editingMember?.email}
        onClose={closeEditDialog}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeEditDialog}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSaveMember} disabled={savingMember}>
              {savingMember ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="edit-name">Name</Label>
            <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="space-y-2" role="group" aria-labelledby="edit-cafes-label">
            <Label id="edit-cafes-label">Assigned cafes</Label>
            <CafeAccessPicker cafes={cafes} selectedIds={editCafeIds} onToggle={toggleEditCafe} />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-sheet p-3">
            <input
              type="checkbox"
              checked={editCanSpendCredits}
              onChange={(event) => setEditCanSpendCredits(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-rule bg-sheet text-guava-red-text"
            />
            <span>
              <span className="block text-sm font-medium text-text">Allow Guava Credit spending</span>
              <span className="mt-1 block text-xs leading-5 text-muted">
                Permission applies immediately to metered AI and data tools.
              </span>
            </span>
          </label>
        </div>
      </Dialog>
    </>
  )
}
