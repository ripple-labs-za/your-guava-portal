import { Appearance } from '@/components/ui/Appearance'
import { Link } from 'react-router'
import { ArrowRight, Cable, SlidersHorizontal, Users } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AccountSettingsContent } from '@/pages/Account'
import { useSettingsEditor } from '@/pages/settings/useSettingsEditor'
import { TradingHours } from '@/pages/settings/TradingHours'
import { CafeDetails } from '@/pages/settings/CafeDetails'

export default function Settings() {
  const model = useSettingsEditor()
  const { sectionSummary, loadState, visibleSections, activeSection, selectSection, loadCafe } = model

  return (
    <AppLayout title="Settings">
      <div className="space-y-6 2xl:space-y-0 2xl:pl-[244px]">
        <aside className="h-fit rounded-lg border border-border bg-surface p-2 2xl:fixed 2xl:left-[calc(15rem+2rem)] 2xl:top-20 2xl:z-20 2xl:w-[220px] 2xl:max-h-[calc(100vh-6rem)] 2xl:overflow-y-auto">
          <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1" aria-label="Settings sections">
            {visibleSections.map((section) => {
              const Icon = section.icon
              const active = activeSection === section.id

              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => selectSection(section.id)}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'flex w-full items-start gap-3 rounded-lg border-l-2 border-guava-red bg-guava-red/10 px-3 py-2.5 text-left text-guava-red-text'
                      : 'flex w-full items-start gap-3 rounded-lg border-l-2 border-transparent px-3 py-2.5 text-left text-muted transition-colors hover:bg-surface-2 hover:text-text'
                  }
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block text-sm font-medium">{section.label}</span>
                    <span className={active ? 'hidden lg:block text-xs text-guava-red-muted' : 'hidden lg:block text-xs text-muted'}>
                      {section.description}
                    </span>
                  </span>
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">
          {activeSection === 'general' && (
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[0.9fr_1.1fr]">
        {loadState === 'loading' && (
          <div className="xl:col-span-2 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted" role="status">
            Loading the active cafe settings...
          </div>
        )}
        {loadState === 'error' && (
          <div className="xl:col-span-2 flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <div>
              <p className="text-sm font-medium text-danger">Cafe settings are unavailable</p>
              <p className="mt-1 text-xs text-muted">Nothing can be edited until the saved settings load successfully.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => loadCafe()}>
              Try again
            </Button>
          </div>
        )}
        <TradingHours model={model} />

        <CafeDetails model={model} />
            </div>
          )}

          {activeSection === 'account' && (
            <>
              <div className="rounded-2xl bg-surface p-2"><Appearance /></div>
              <AccountSettingsContent section="account" />
            </>
          )}
          {activeSection === 'billing' && <AccountSettingsContent section="billing" />}

          {activeSection === 'prediction' && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-guava-green" />
              <CardTitle>Forecast Factors</CardTitle>
            </div>
            <CardDescription>
              Weather, holidays and events can change expected sales.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-sheet p-4">
              {sectionSummary.factorsTotal ? (
                <p className="mb-3 text-sm text-text">
                  <span className="font-semibold">{sectionSummary.factorsUnlocked}</span> of{' '}
                  <span className="font-semibold">{sectionSummary.factorsTotal}</span> forecast factors are
                  unlocked on your {sectionSummary.plan ?? 'current'} plan.
                </p>
              ) : null}
              <p className="text-sm text-muted">Review the rules in Planning.</p>
            </div>
            <div className="flex justify-end">
              <Button asChild>
                <Link to="/planning/factors?view=rules">
                  Open Forecast Factors
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
          )}

          {activeSection === 'integrations' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Cable className="w-4 h-4 text-guava-green" />
                  <CardTitle>Integrations</CardTitle>
                </div>
                <CardDescription>Export a sales file from your point of sale and upload it to Guava.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3">
                <Button asChild><Link to="/data-health">Upload sales <ArrowRight className="size-4" /></Link></Button>
                <Link to="/integrations" className="py-3 text-sm text-guava-green">Open Integrations</Link>
              </CardContent>
            </Card>
          )}

          {activeSection === 'team' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-guava-green" />
                  <CardTitle>Team</CardTitle>
                </div>
                <CardDescription>
                  Manage users, owner access, and cafe membership from the team workspace.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border bg-sheet p-4">
                  {sectionSummary.seatsIncluded ? (
                    <p className="mb-3 text-sm text-text">
                      <span className="font-semibold">{sectionSummary.seatsUsed}</span> of{' '}
                      <span className="font-semibold">{sectionSummary.seatsIncluded}</span> seats used
                      {sectionSummary.locationsIncluded ? (
                        <> · <span className="font-semibold">{sectionSummary.locationsUsed}</span> of{' '}
                          <span className="font-semibold">{sectionSummary.locationsIncluded}</span> locations</>
                      ) : null}
                    </p>
                  ) : null}
                  <p className="text-sm font-medium text-text">Access management</p>
                  <p className="mt-1 text-sm text-muted">
                    User invitations and roles stay together with the rest of account setup.
                  </p>
                </div>
                <div className="flex justify-end">
                  <Button asChild>
                    <Link to="/team">
                      Open Team
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
