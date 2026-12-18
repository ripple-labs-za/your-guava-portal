import { History as HistoryIcon } from '@/components/ui/glyphs'
import { type useHistoryReport } from '@/pages/history/useHistoryReport'
import { PERIODS } from '@/pages/history/historyLabels'

export function HistoryControls({ model }: { model: ReturnType<typeof useHistoryReport> }) {
  const { days, selectPeriod } = model
  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted">
          <HistoryIcon className="h-4 w-4 text-guava-red-text" />
          Live forecasts and backtests
        </div>
        <div className="guava-range" role="group" aria-label="History period">
          {PERIODS.map((period) => (
            <button
              type="button"
              key={period.days}
              aria-pressed={days === period.days}
              onClick={() => selectPeriod(period.days)}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
