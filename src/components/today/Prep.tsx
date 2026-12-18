import { useSearchParams } from 'react-router'
import { menuProduct } from '@/lib/menuProduct'
import { ProductArt } from '@/components/ui/ProductArt'
import type { Forecast, ForecastItem } from '@/types'
import { isOccasionalSeller } from '@/lib/forecastItems'

export function PredictedOutput({
  items,
  coverage,
}: {
  items: ForecastItem[]
  coverage?: Forecast['forecastCoverage']
}) {
  const [query, setQuery] = useSearchParams()
  const filter = query.get('prep') === 'food' ? 'Food' : query.get('prep') === 'drinks' ? 'Drinks' : 'All'
  const setFilter = (label: string) => {
    const next = new URLSearchParams(query)
    if (label === 'All') next.delete('prep')
    else next.set('prep', label.toLowerCase())
    setQuery(next, { replace: true, preventScrollReset: true })
  }
  const filtered = items.filter(item => {
    const kind = menuProduct(item.itemName).kind
    if (filter === 'Drinks') return kind === 'drink'
    if (filter === 'Food') return kind === 'food'
    return true
  })
  const planned = filtered.filter(item => !isOccasionalSeller(item)).sort((a, b) => b.predictedQty - a.predictedQty)
  const peak = Math.max(1, planned[0]?.predictedQty ?? 0)
  const occasional = filtered.filter((item) => isOccasionalSeller(item))
  const gradedItems = items.filter((item) => item.confidence != null)
  // The backend caps confidence by evidence on purpose, so a cafe one week in
  // gets `low` on every line however busy it is. Saying so once at the top is
  // more honest than twenty identical annotations.
  const allLowConfidence =
    gradedItems.length > 0 && gradedItems.every((item) => item.confidence === 'low')
  const itemsTruncated =
    coverage != null &&
    typeof coverage.itemCount === 'number' &&
    typeof coverage.storedItemCount === 'number' &&
    coverage.storedItemCount < coverage.itemCount

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-xl font-semibold">Prep list</h2>
        <div role="group" aria-label="Show products" className="rounded-xl bg-surface-2 flex gap-1 p-1">
          {['All', 'Drinks', 'Food'].map(label => (
            <button key={label} type="button" aria-pressed={filter === label}
              className="text-xs font-medium min-h-9 rounded-lg px-3 text-muted aria-pressed:bg-action aria-pressed:text-on-action"
              onClick={() => setFilter(label)}>{label}</button>
          ))}
        </div>
      </div>
      {!filtered.length && <p role="status" className="text-muted py-4">No matching items for this day.</p>}
      {allLowConfidence && (
        <p className="text-xs text-muted">
          Every line below is low confidence — there is not much matching history behind these
          numbers yet, whatever the volume.
        </p>
      )}
      {itemsTruncated && coverage && (
        <p className="text-xs text-muted">
          Showing the {coverage.storedItemCount} largest of {coverage.itemCount} forecast lines.
          Forecast revenue and total items cover all {coverage.itemCount}.
        </p>
      )}
      {planned.length > 0 && (
        <div className="divide-y divide-border">
          {planned.map((item, index) => (
            <ItemCard
              key={item.itemName}
              eager={index < 6}
              peak={peak}
              itemName={item.itemName}
              predictedQty={item.predictedQty}
              // When every line is low the grid says so once at the top, so
              // the tiles say nothing at all — repeating it twenty times in
              // text only a screen reader hears is the same flattening the
              // banner exists to avoid.
              confidence={allLowConfidence ? undefined : item.confidence}
              showNote={!allLowConfidence && item.confidence === 'low'}
            />
          ))}
        </div>
      )}

      {occasional.length > 0 && (
        <div>
          <div className="flex flex-wrap items-baseline gap-2 mb-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Occasional sellers
            </h4>
            <span className="text-xs text-muted">
              under 2 a day — keep a few on hand rather than ordering to a number
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {occasional.map((item) => (
              <span
                key={item.itemName}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted"
                title={`${item.itemName} — typically ${item.predictedQty} a day`}
              >
                <span className="min-w-0 break-words">{item.itemName}</span>
                {/* "~0" reads as broken; for these lines the honest signal is
                    "some days none", not a number to order against. */}
                <span className="tabular-nums text-muted">
                  {item.predictedQty > 0 ? `~${item.predictedQty}` : 'rare'}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ItemCard({
  eager,
  peak,
  itemName,
  predictedQty,
  confidence,
  showNote = false,
}: {
  eager: boolean
  peak: number
  itemName: string
  predictedQty: number
  confidence?: ForecastItem['confidence']
  /** Whether `low` is printed. False when every line is low and the grid says
   *  so once at the top; the grade is still announced either way. */
  showNote?: boolean
}) {

  return (
    <div className="flex items-center gap-3 py-2 min-h-14">
      <ProductArt name={itemName} eager={eager} />
      <div className="min-w-0 flex-1 break-words text-[15px] font-medium">
        <span title={itemName}>{itemName}</span>
        {showNote ? <p className="text-guava-yellow text-xs">low confidence</p>
          : confidence && <span className="sr-only">{confidence} confidence</span>}
      </div>
      <div aria-hidden="true" className="w-1/5 h-1.5 rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-chart" style={{ width: (predictedQty / peak * 100) + '%' }} />
      </div>
      <span className="min-w-8 text-right font-semibold text-lg tabular-nums">{predictedQty}</span>
    </div>
  )
}
