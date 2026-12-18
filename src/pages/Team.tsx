import { Link } from 'react-router'
import { AlertCircle, Clock3, RefreshCw, ShieldCheck, Store, UserPlus, Users } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useTeamActions } from '@/pages/team/useTeamActions'
import { MemberList } from '@/pages/team/MemberList'
import { Locations } from '@/pages/team/Locations'
import { MemberForms } from '@/pages/team/MemberForms'
import { TeamConfirmations } from '@/pages/team/TeamConfirmations'
import { Toast, StatTile, formatExpiry } from '@/pages/team/teamSummary'

export default function Team() {
  const model = useTeamActions()
  const {
    isOwner, invitations, locationUsage, loading, loadError, toast, inviteOpen,
    invitationActionId, setInvitationPendingRevoke, fetchData, managerCount, seatLimitReached,
    seatValue, seatSub, locationPlan, locationLimitReached, locationValue, locationSub,
    openInviteDialog, openLocationDialog, handleResendInvitation,
  } = model

  if (!isOwner) {
    return (
      <AppLayout title="Team">
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center">
            <AlertCircle className="h-8 w-8 text-danger" />
          </div>
          <h2 className="mb-2 text-xl font-semibold text-text">Access Denied</h2>
          <p className="max-w-md text-sm text-muted">
            Only account owners can manage organisation seats. Contact your organisation owner for access changes.
          </p>
          <Link to="/today" className="mt-4 text-guava-green">Back to Today</Link>
        </div>
      </AppLayout>
    )
  }

  if (loading) {
    return (
      <AppLayout title="Team">
        <div role="status" aria-label="Loading team" className="loading-feedback flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-guava-red/30 border-t-guava-red" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Team">
      <div className="space-y-6">
        {!(inviteOpen && toast?.seatLimit) && <Toast toast={toast} />}

        {loadError && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="text-sm font-medium text-danger">Team data could not be loaded</p>
              <p className="mt-1 text-xs text-muted">
                This is a loading failure, not a change to your organisation. Nothing has been removed.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void fetchData()}>
              Try again
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {(locationLimitReached || seatLimitReached) && (
            <Link className="mr-auto py-2 text-sm text-guava-green" to="/settings?section=billing">
              {locationLimitReached && seatLimitReached ? 'Team and locations full' : locationLimitReached ? 'All locations in use' : 'All seats in use'} · View plans
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={openLocationDialog}
            disabled={locationLimitReached}
            title={locationLimitReached ? `Location limit reached on the ${locationPlan ?? 'current'} plan` : undefined}
          >
            <Store className="h-3.5 w-3.5" />
            Add location
          </Button>
          <Button variant="success" size="sm" onClick={openInviteDialog} disabled={seatLimitReached}>
            <UserPlus className="h-3.5 w-3.5" />
            Add member
          </Button>
        </div>

        <div className="team-summary team-overview">
          <img width="850" height="740" src="/art/studio/store.webp" alt="" loading="lazy" />
          <StatTile
            label="Seats"
            value={loadError ? '-' : seatValue}
            sub={loadError ? 'Seat usage unavailable' : seatSub}
            icon={Users}
            tone={loadError ? 'neutral' : seatLimitReached ? 'warn' : 'good'}
          />
          <StatTile
            label="Managers"
            value={loadError ? '-' : String(managerCount)}
            sub={loadError ? 'Manager count unavailable' : managerCount === 1 ? '1 manager account' : `${managerCount} manager accounts`}
            icon={ShieldCheck}
          />
          <StatTile
            label="Locations"
            value={loadError ? '-' : locationValue}
            sub={loadError ? 'Location usage unavailable' : locationSub}
            icon={Store}
            tone={!loadError && locationUsage ? (locationLimitReached ? 'warn' : 'good') : 'neutral'}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <MemberList model={model} />

          <Locations model={model} />
        </div>

        {invitations.length > 0 && (
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-guava-yellow" />
                Invitations
              </CardTitle>
              <CardDescription>
                Pending invitations reserve seats. Expired invitations can be resent or revoked.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {invitations.map((invitation) => {
                const busy = invitationActionId === invitation._id
                return (
                  <div key={invitation._id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text">{invitation.name}</p>
                      <p className="mt-1 truncate text-xs text-muted" title={invitation.email}>{invitation.email}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant={invitation.status === 'expired' ? 'destructive' : 'warning'}>
                          {invitation.status}
                        </Badge>
                        {/* The card says expiry matters and that pending
                            invitations hold seats — without a date the owner
                            cannot decide between waiting and revoking. */}
                        {invitation.expiresAt && (
                          <span className="text-xs text-muted">
                            {`${invitation.status === 'expired' ? 'Expired' : 'Expires'} ${formatExpiry(invitation.expiresAt)}`}
                          </span>
                        )}
                        {invitation.permissions?.canSpendCredits && (
                          <Badge variant="secondary">Can spend credits</Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {invitation.cafeIds.map((cafe) => (
                        <Badge key={cafe._id} variant="secondary">{cafe.name}</Badge>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 md:justify-end">
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => handleResendInvitation(invitation)}>
                        <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                        Resend
                      </Button>
                      <Button type="button" variant="ghost" size="sm" disabled={busy} className="text-danger" onClick={() => setInvitationPendingRevoke(invitation)}>
                        Revoke
                      </Button>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}
      </div>

      {model.decision.panel}
      <MemberForms model={model} />

      <TeamConfirmations model={model} />
    </AppLayout>
  )
}
