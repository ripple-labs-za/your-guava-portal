import { Crown, Edit3, Mail, Trash2, UserPlus, Users } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { type useTeamActions } from '@/pages/team/useTeamActions'
import { Initials } from '@/pages/team/TeamDialog'

export function MemberList({ model }: { model: ReturnType<typeof useTeamActions> }) {
  const {
    members, seats, loadError, setMemberPendingRemoval, sortedMembers, seatLimitReached,
    openInviteDialog, beginEdit, beginOwnershipTransfer,
  } = model
  return (
    <>
      <Card id="team-members" tabIndex={-1} className="overflow-hidden">
        <CardHeader className="border-b border-border">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-guava-red-text" />
                Team members
              </CardTitle>
              <CardDescription>{loadError ? 'Member count unavailable' : `${members.length} member${members.length === 1 ? '' : 's'}`}</CardDescription>
            </div>
            {seats && (
              <Badge variant={seatLimitReached ? 'destructive' : 'secondary'} className="w-fit">
                {seats.plan} plan
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loadError && sortedMembers.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-muted">Team members could not be loaded.</p>
            </div>
          ) : sortedMembers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center">
                <Users className="h-5 w-5 text-muted" />
              </div>
              <h3 className="text-sm font-semibold text-text">No team members yet</h3>
              <Button className="mt-4" size="sm" onClick={openInviteDialog} disabled={seatLimitReached}>
                <UserPlus className="h-3.5 w-3.5" />
                Add member
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {sortedMembers.map((member) => (
                <div
                  key={member._id}
                  className="grid gap-4 px-5 py-4 lg:grid-cols-[minmax(240px,1.2fr)_120px_minmax(220px,1fr)_92px] lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Initials name={member.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text">{member.name}</p>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate" title={member.email}>{member.email}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Badge variant={member.role === 'owner' ? 'success' : 'warning'}>{member.role}</Badge>
                  </div>

                  <div className="min-w-0">
                    {member.cafeIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {member.cafeIds.map((cafe) => (
                          <Badge key={cafe._id} variant="secondary" className="max-w-42 truncate">
                            {cafe.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted">No cafe access</span>
                    )}
                    {member.role === 'manager' && (
                      <div className="mt-2">
                        <Badge
                          variant={member.permissions?.canSpendCredits ? 'warning' : 'secondary'}
                        >
                          {member.permissions?.canSpendCredits
                            ? 'Can spend Guava Credits'
                            : 'No credit spending'}
                        </Badge>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 lg:justify-end">
                    {member.role === 'manager' ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => beginOwnershipTransfer(member)}
                          aria-label={`Transfer ownership to ${member.name}`}
                        >
                          <Crown className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => beginEdit(member)}
                          aria-label={`Edit ${member.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setMemberPendingRemoval(member)}
                          className="text-muted hover:text-danger"
                          aria-label={`Remove ${member.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      // Explains the absent actions rather than repeating the
                      // role badge shown two columns to the left.
                      <span className="text-xs text-muted">Owners can&rsquo;t be removed</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
