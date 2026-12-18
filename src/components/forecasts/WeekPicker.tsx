import { useState } from 'react'
import type { Forecast } from '@/types'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import { formatZAR } from '@/lib/money'
import { isOccasionalSeller } from '@/lib/forecastItems'
import { ProductArt } from '@/components/ui/ProductArt'
import { ChevronRight } from '@/components/ui/glyphs'

type Props = {
  days: Forecast[]
  peak: Forecast
  selected?: string
  onSelect?: (id: string) => void
  open: (id: string) => void
}

function date(day: Forecast, short = false) {
  return parseDateOnly(forecastDateKey(day)).toLocaleDateString('en-ZA', {
    weekday: short ? 'short' : 'long', ...(short ? {} : { day: 'numeric', month: 'short' }),
  })
}

function available(day: Forecast) {
  return day.availability?.status !== 'insufficient_data' && day.availability?.status !== 'closed'
}

export function WeekPicker({ days, peak, open, selected, onSelect }: Props) {
  const [choice, setChoice] = useState<string>()
  const day = days.find(d => d._id === (selected ?? choice)) ?? peak
  const previous = days[days.indexOf(day) - 1]
  const compare = previous && available(previous)
  const items = day.items.filter(i => !isOccasionalSeller(i))
    .sort((a,b) => b.predictedQty - a.predictedQty).slice(0, 5)
  return (
    <div className="week-focus">
      <div className="week-columns" role="group" aria-label="Daily revenue forecast">
        {days.map(d => {
          const active = d._id === day._id
          const value = available(d) ? formatZAR(d.totalPredictedRevenue)
            : d.availability?.status === 'closed' ? 'Closed' : 'Pending'
          return (
            <button type="button" key={d._id} aria-pressed={active}
              title={value} aria-label={date(d) + ' · ' + value} onClick={() => (onSelect ?? setChoice)(d._id)}>
              <span className="hidden sm:inline">{value}</span>
              <i style={{height: available(d) ? Math.max(2, 112 * d.totalPredictedRevenue / Math.max(1, peak.totalPredictedRevenue)) : 0}} />
              <span>{date(d, true)}</span>
            </button>
          )
        })}
      </div>
      <section aria-live="polite" className="p-5 sm:p-6 min-w-0">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-semibold text-lg">{date(day)}</h2>
          {available(day) && <button type="button" className="text-brand flex items-center gap-1 text-sm min-h-11"
            aria-label={'Open forecast details for ' + date(day)} onClick={() => open(day._id)}>
            {formatZAR(day.totalPredictedRevenue)} <ChevronRight className="size-4" />
          </button>}
        </div>
        {available(day) ? (
          <>
            <p className="text-muted mb-2 text-sm">
              {compare ? 'Change from ' + date(previous) : 'Predicted quantities'}
            </p>
            {items.length === 0 && <p className="text-muted text-sm">Open the day for more detail.</p>}
            {items.map(item => {
              const prior = compare ? previous.items.find(other => other.itemName === item.itemName) : undefined
              const delta = prior && !isOccasionalSeller(prior) ? item.predictedQty - prior.predictedQty : null
              return (
                <div key={item.itemName} className="flex gap-3 items-center min-h-14 border-b last:border-0">
                  <ProductArt name={item.itemName} />
                  <div className="flex-1 text-sm break-words min-w-0">
                    {item.itemName}
                    {item.confidence === 'low' && <p className="text-xs text-guava-yellow">Low confidence</p>}
                  </div>
                  {delta != null && <span className="text-sm text-muted tabular-nums">{delta > 0 ? '+' : ''}{delta}</span>}
                  <span className="text-lg font-semibold tabular-nums text-right min-w-9">{item.predictedQty}</span>
                </div>
              )
            })}
          </>
        ) : <p className="text-muted">{day.availability?.reason || 'No item forecast available.'}</p>}
      </section>
    </div>
  )
}
