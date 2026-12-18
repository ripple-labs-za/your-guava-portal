import { Link } from 'react-router'
import { Appearance } from '@/components/ui/Appearance'
import { ArrowRight, Cable, SlidersHorizontal, Users, FileText } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { AccountSettingsContent } from '@/pages/Account'
import { useSettingsEditor } from '@/pages/settings/useSettingsEditor'
import { TradingHours } from '@/pages/settings/TradingHours'
import { CafeDetails } from '@/pages/settings/CafeDetails'

function Capacity({ label, used, total }: { label: string; used?: number; total?: number }) {
  if (used == null || !total) return null
  return (
    <div className="settings-capacity">
      <span>{label}</span>
      <strong>{used} <span>of {total}</span></strong>
      <progress aria-label={label} value={used} max={total} />
    </div>
  )
}

export default function Settings() {
  const model = useSettingsEditor()
  const { sectionSummary: summary, loadState, visibleSections, activeSection, selectSection, loadCafe } = model

  return (
    <AppLayout title="Settings">
      {model.searchParams.get('from') === 'first-import' && (
        <Link to="/data-health" className="mb-3 inline-flex min-h-11 items-center font-medium text-brand">Back to import</Link>
      )}
      <div className="settings-page">
        <nav className="settings-nav" aria-label="Settings sections">
          {visibleSections.map(({ icon: Icon, id, label }) => (
            <button type="button" key={id} onClick={() => selectSection(id)}
              aria-current={activeSection === id ? 'page' : undefined}>
              <Icon className="size-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {activeSection === 'general' && (
          <>
            {loadState === 'loading' && <p className="settings-feedback" role="status">Loading the active cafe settings...</p>}
            {loadState === 'error' && (
              <div className="settings-feedback" role="alert">
                <span>Cafe settings are unavailable. Reload to edit your saved details.</span>
                <Button type="button" variant="outline" size="sm" onClick={() => loadCafe()}>Try again</Button>
              </div>
            )}
            <div className="settings-general">
              <CafeDetails model={model} />
              <TradingHours model={model} />
            </div>
          </>
        )}

        {activeSection === 'account' && (
          <div className="settings-account">
            <div className="settings-appearance"><Appearance /></div>
            <AccountSettingsContent section="account" />
          </div>
        )}
        {activeSection === 'billing' && <div className="settings-billing"><AccountSettingsContent section="billing" /></div>}

        {activeSection === 'prediction' && (
          <section className="settings-destination">
            <div>
              <SlidersHorizontal />
              <h2>Forecast Factors</h2>
              <p>Weather, holidays and events can change expected sales. Review the rules in Planning.</p>
              <Link to="/planning/factors?view=rules">Open Forecast Factors <ArrowRight /></Link>
            </div>
            <Capacity label={summary.plan ? `Factors on ${summary.plan}` : 'Available factors'}
              used={summary.factorsUnlocked} total={summary.factorsTotal} />
          </section>
        )}

        {activeSection === 'integrations' && (
          <section className="settings-destination">
            <div>
              <Cable />
              <h2>Integrations</h2>
              <p>Accounting connections (Xero, QuickBooks, Sage) are coming soon. Sales come in from your till's export file.</p>
              <Link to="/integrations">Open Integrations <ArrowRight /></Link>
            </div>
            <div>
              <FileText />
              <h2>Import a file</h2>
              <p>Use a CSV or Excel export from your till. Check the dates and totals before importing.</p>
              <Link to="/data-health">Upload sales <ArrowRight /></Link>
            </div>
          </section>
        )}

        {activeSection === 'team' && (
          <section className="settings-destination">
            <div>
              <Users />
              <h2>Team access</h2>
              <p>Invite a manager or change who can access each café.</p>
              <Link to="/team">Open Team <ArrowRight /></Link>
            </div>
            <Capacity label="Seats used" used={summary.seatsUsed} total={summary.seatsIncluded} />
            <Capacity label="Locations" used={summary.locationsUsed} total={summary.locationsIncluded} />
          </section>
        )}
      </div>
    </AppLayout>
  )
}
