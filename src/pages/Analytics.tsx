import { formatDayKey, type QueriedWindow } from '@/lib/analyticsWindow'
import { useState, useRef, type KeyboardEvent } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { cn } from '@/lib/utils'
import { type TabId, TABS, type PeriodId, PeriodSelector } from '@/components/performance/report'
import { RevenueTab } from '@/components/performance/RevenueTab'
import { ItemsTab } from '@/components/performance/ItemsTab'
import { HeatmapTab } from '@/components/performance/HeatmapTab'
import { CustomersTab } from '@/components/performance/CustomersTab'
import { CombosTab } from '@/components/performance/CombosTab'

export default function Analytics() {
  const [activeTab, setActiveTab] = useState<TabId>('revenue')
  const [queried, setQueried] = useState<QueriedWindow | null>(null)
  const selectTab = (id: TabId) => {
    if (id === activeTab) return
    setQueried(null)
    setActiveTab(id)
  }
  const changePeriod = (value: PeriodId) => {
    if (value === period) return
    setQueried(null)
    setPeriod(value)
  }
  // One range for the page. Per-tab state reset the selector on every switch,
  // so a user comparing one window across tabs ended up reading 7-day revenue
  // against 90-day items without being told the window had changed.
  const [period, setPeriod] = useState<PeriodId>('30d')
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>())

  const focusTab = (id: TabId) => {
    selectTab(id)
    tabRefs.current.get(id)?.focus()
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const index = TABS.findIndex((tab) => tab.id === activeTab)
    focusTab(TABS[(index + step + TABS.length) % TABS.length].id)
  }

  return (
    <AppLayout title="Performance">
      {/* Bare buttons announced as five unrelated controls with no selected
          state, so a screen-reader user could not tell which view they were
          looking at. */}
      <div
        role="tablist"
        aria-label="Performance views"
        className="flex items-center gap-1 mb-4 border-b border-border pb-px overflow-x-auto report-tabs"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`analytics-tab-${tab.id}`}
            ref={(node) => {
              if (node) tabRefs.current.set(tab.id, node)
              else tabRefs.current.delete(tab.id)
            }}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls={`analytics-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => selectTab(tab.id)}
            onKeyDown={handleTabKeyDown}
            className={cn(
              'px-4 py-2.5 text-sm font-medium transition-colors relative',
              activeTab === tab.id
                ? 'text-guava-red-text'
                : 'text-muted hover:text-text'
            )}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-guava-red rounded-full" />
            )}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <PeriodSelector period={period} onChange={changePeriod} />
        <p role="status" className="text-muted text-xs">
          {queried && (<>
            Showing {formatDayKey(queried.startDay)} – {formatDayKey(queried.endDay)} · {queried.days}{' '}
            {queried.days === 1 ? 'day' : 'days'}
            {queried.timezone ? ` · ${queried.timezone}` : ''}
            {queried.defaulted ? ' (defaulted)' : ''}
          </>)}
        </p>
      </div>

      {/* Tab Content */}
      <div
        role="tabpanel"
        id={`analytics-panel-${activeTab}`}
        aria-labelledby={`analytics-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === 'revenue' && <RevenueTab period={period} onWindow={setQueried} />}
        {activeTab === 'items' && <ItemsTab period={period} onWindow={setQueried} />}
        {activeTab === 'heatmap' && <HeatmapTab period={period} onWindow={setQueried} />}
        {activeTab === 'customers' && <CustomersTab period={period} onWindow={setQueried} />}
        {activeTab === 'combos' && <CombosTab period={period} onWindow={setQueried} />}
      </div>
    </AppLayout>
  )
}
