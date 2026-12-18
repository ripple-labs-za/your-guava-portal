import { CalendarDays, CloudSun, Percent, Save, SlidersHorizontal, Zap } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { type useFactorRules } from '@/pages/factors/useFactorRules'
import { ToggleRow, NumberField, FactorRuleCard, FACTOR_STATUS_BADGE } from '@/pages/factors/FactorFields'
import { formatPlanName } from '@/pages/factors/factorAvailability'

export function RuleEditor({ model }: { model: ReturnType<typeof useFactorRules> }) {
  const {
    isOwner, settings, saving, entitlementFor, isUnlocked, statusFor, canEditRule, updateNumber,
    updateBoolean, resetSettings, saveSettings,
  } = model
  if (!settings) return null
  const paydayPlan = entitlementFor('payday')?.requiredPlan
  const paydaySuffix = paydayPlan ? ` (${formatPlanName(paydayPlan)})` : ''
  // Calendar and learning each contain two entitlements. Keep the card visible
  // when either one is included, even if its other controls are locked.
  const groups = [
    {
      status: statusFor('weather'),
      available: isUnlocked('weather'),
      fields: (
        <FactorRuleCard key="weather" title="Weather" icon={<CloudSun className="h-4 w-4 text-info" />} entitlement={entitlementFor('weather')} status={statusFor('weather')}>
          <ToggleRow label="Weather enabled" checked={settings.weather.enabled} disabled={!canEditRule('weather')} onChange={(value) => updateBoolean('weather', 'enabled', value)} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <NumberField id="weather-hot" label="Hot day starts at" value={settings.weather.hotTemp} min={-10} max={45} suffix="C" disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'hotTemp', value)} />
            <NumberField id="weather-cold" label="Cold day below" value={settings.weather.coldTemp} min={-10} max={45} suffix="C" disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'coldTemp', value)} />
            <NumberField id="weather-rain" label="Rain" value={settings.weather.rainPct} disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'rainPct', value)} />
            <NumberField id="weather-hot-cold-drinks" label="Hot day cold drinks" value={settings.weather.hotColdDrinkPct} disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'hotColdDrinkPct', value)} />
            <NumberField id="weather-hot-coffee" label="Hot day coffee" value={settings.weather.hotCoffeePct} disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'hotCoffeePct', value)} />
            <NumberField id="weather-cold-coffee" label="Cold day coffee" value={settings.weather.coldCoffeePct} disabled={!canEditRule('weather')} onChange={(value) => updateNumber('weather', 'coldCoffeePct', value)} />
          </div>
        </FactorRuleCard>
      ),
    },
    {
      status: statusFor('holiday'),
      available: isUnlocked('holiday') || isUnlocked('payday'),
      fields: (
        <FactorRuleCard key="holiday" title="Calendar" icon={<CalendarDays className="h-4 w-4 text-guava-yellow" />} entitlement={entitlementFor('holiday')} status={statusFor('holiday')}>
          <ToggleRow label="Holiday factors enabled" checked={settings.holiday.enabled} disabled={!canEditRule('holiday')} onChange={(value) => updateBoolean('holiday', 'enabled', value)} />
          <ToggleRow label={`Payday factor enabled${paydaySuffix}`} checked={settings.payday.enabled} disabled={!canEditRule('payday')} onChange={(value) => updateBoolean('payday', 'enabled', value)} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <NumberField id="holiday-public" label="Public holiday" value={settings.holiday.publicPct} disabled={!canEditRule('holiday')} onChange={(value) => updateNumber('holiday', 'publicPct', value)} />
            <NumberField id="holiday-school" label="School holiday" value={settings.holiday.schoolPct} disabled={!canEditRule('holiday')} onChange={(value) => updateNumber('holiday', 'schoolPct', value)} />
            <NumberField id="holiday-combined" label="Public + school holiday" value={settings.holiday.combinedPct} disabled={!canEditRule('holiday')} onChange={(value) => updateNumber('holiday', 'combinedPct', value)} />
            <NumberField id="payday" label={`Payday${paydaySuffix}`} value={settings.payday.pct} disabled={!canEditRule('payday')} onChange={(value) => updateNumber('payday', 'pct', value)} />
          </div>
        </FactorRuleCard>
      ),
    },
    {
      status: statusFor('loadShedding'),
      available: isUnlocked('loadShedding'),
      fields: (
        <FactorRuleCard key="loadShedding" title="Load Shedding" icon={<Zap className="h-4 w-4 text-guava-yellow" />} entitlement={entitlementFor('loadShedding')} status={statusFor('loadShedding')}>
          <ToggleRow label="Load shedding enabled" checked={settings.loadShedding.enabled} disabled={!canEditRule('loadShedding')} onChange={(value) => updateBoolean('loadShedding', 'enabled', value)} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <NumberField id="load-1-2" label="Stage 1-2" value={settings.loadShedding.stage1To2Pct} disabled={!canEditRule('loadShedding')} onChange={(value) => updateNumber('loadShedding', 'stage1To2Pct', value)} />
            <NumberField id="load-3-4" label="Stage 3-4" value={settings.loadShedding.stage3To4Pct} disabled={!canEditRule('loadShedding')} onChange={(value) => updateNumber('loadShedding', 'stage3To4Pct', value)} />
            <NumberField id="load-5-plus" label="Stage 5+" value={settings.loadShedding.stage5PlusPct} disabled={!canEditRule('loadShedding')} onChange={(value) => updateNumber('loadShedding', 'stage5PlusPct', value)} />
          </div>
        </FactorRuleCard>
      ),
    },
    {
      available: isUnlocked('events'),
      fields: (
        <FactorRuleCard key="events" title="Events" icon={<Percent className="h-4 w-4 text-info" />} entitlement={entitlementFor('events')}>
          <ToggleRow label="Event factors enabled" checked={settings.events.enabled} disabled={!canEditRule('events')} onChange={(value) => updateBoolean('events', 'enabled', value)} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <NumberField id="event-low" label="Low event" value={settings.events.lowPct} disabled={!canEditRule('events')} onChange={(value) => updateNumber('events', 'lowPct', value)} />
            <NumberField id="event-medium" label="Medium event" value={settings.events.mediumPct} disabled={!canEditRule('events')} onChange={(value) => updateNumber('events', 'mediumPct', value)} />
            <NumberField id="event-high" label="High event" value={settings.events.highPct} disabled={!canEditRule('events')} onChange={(value) => updateNumber('events', 'highPct', value)} />
          </div>
        </FactorRuleCard>
      ),
    },
    {
      available: isUnlocked('stock'),
      fields: (
        <FactorRuleCard key="stock" title="Stock Buffer" icon={<Percent className="h-4 w-4 text-guava-green" />} entitlement={entitlementFor('stock')}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <NumberField id="stock-safety" label="Safety margin" value={settings.stock.safetyMarginPct} min={0} max={100} disabled={!canEditRule('stock')} onChange={(value) => updateNumber('stock', 'safetyMarginPct', value)} />
            <NumberField id="stock-bias" label="Stock bias cap" value={settings.stock.maxBiasPct} min={0} max={100} disabled={!canEditRule('stock')} onChange={(value) => updateNumber('stock', 'maxBiasPct', value)} />
          </div>
        </FactorRuleCard>
      ),
    },
    {
      available: isUnlocked('history') || isUnlocked('learning'),
      fields: (
        <FactorRuleCard key="history" title="History & Learning" icon={<SlidersHorizontal className="h-4 w-4 text-info" />} entitlement={entitlementFor('learning')}>
          <ToggleRow label="Learning correction enabled" checked={settings.learning.enabled} disabled={!canEditRule('learning')} onChange={(value) => updateBoolean('learning', 'enabled', value)} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <NumberField id="history-weeks" label="History lookback" value={settings.history.maxWeeks} min={1} max={16} suffix="wks" disabled={!canEditRule('history')} onChange={(value) => updateNumber('history', 'maxWeeks', value)} />
              {/* The card's lock badge describes the *learning*
                  entitlement; this field is gated by `history`,
                  which can require a different plan. Without this the
                  only numeric field on the card is greyed out with
                  nothing on screen explaining why. */}
              {!isUnlocked('history') && (
                <p className="text-xs text-muted">
                  Unlock on {formatPlanName(entitlementFor('history')?.requiredPlan)} to change the
                  history lookback.
                </p>
              )}
            </div>
          </div>
        </FactorRuleCard>
      ),
    },
  ]
  // Sort a copy so keyboard order matches the visible order. A disconnected
  // source can still be configured, but it follows the rules in use.
  const disconnected = (group: typeof groups[number]) =>
    Number(Boolean(group.status && FACTOR_STATUS_BADGE[group.status.state]))
  const included = groups.filter(group => group.available)
    .sort((left, right) => disconnected(left) - disconnected(right))
  const locked = groups.filter(group => !group.available)
  return (
    <div className="rule-editor space-y-5">
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {included.map(group => group.fields)}
      </div>
      {locked.length > 0 && (
        <details className="border-y border-border">
          <summary className="cursor-pointer py-4 text-sm font-medium">
            Rules on other plans ({locked.length})
          </summary>
          <div className="grid grid-cols-1 items-start gap-4 pb-5 xl:grid-cols-2">
            {locked.map(group => group.fields)}
          </div>
        </details>
      )}

      <div className="rule-actions">
        {!isOwner && (
          <p id="factors-owner-only" className="mr-auto self-center text-sm text-muted">
            Only the account owner can change forecast rules.
          </p>
        )}
        {/* Names its blast radius: it sits beside Save Factors and
            replaces every tuned rule on the page. */}
        <Button type="button" variant="ghost" className="whitespace-normal text-xs" onClick={resetSettings} disabled={!isOwner || saving}>
          Reset all rules to defaults
        </Button>
        <Button
          type="button"
          onClick={saveSettings}
          disabled={saving || !isOwner}
          aria-describedby={isOwner ? undefined : 'factors-owner-only'}
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Factors'}
        </Button>
      </div>
    </div>
  )
}
