import { useState } from 'react'
import { Coffee, Snowflake, UtensilsCrossed, ShoppingBag, CakeSlice, Croissant, Sandwich, Cookie, GlassWater, Leaf } from '@/components/ui/glyphs'
import type { Forecast, ForecastItem } from '@/types'
import { isOccasionalSeller } from '@/lib/forecastItems'

type ItemCategory = 'coffee' | 'cold_drink' | 'food' | 'water' | 'retail' | 'other'

function categoriseItem(name: string): ItemCategory {
  const n = name.toLowerCase()
  if (/tea|juice|coke|soda/.test(n)) return 'cold_drink'
  if (/toast|bagel|bacon|salad/.test(n)) return 'food'
  if (n.includes('still') || n.includes('sparkling') || n.includes('water')) return 'water'
  if (n.includes('iced') || n.includes('cold brew') || n.includes('iced coffee')) return 'cold_drink'
  if (n.includes('matcha') && n.includes('iced')) return 'cold_drink'
  if (
    n.includes('flat white') || n.includes('long white') || n.includes('cappuccino') ||
    n.includes('cortado') || n.includes('espresso') || n.includes('americano') ||
    n.includes('black coffee') || n.includes('mocha') || n.includes('hot choc') ||
    n.includes('latte') || n.includes('pour over') || n.includes('red espresso') ||
    n.includes('matcha')
  ) return 'coffee'
  if (
    n.includes('muffin') || n.includes('croissant') || n.includes('brownie') ||
    n.includes('cookie') || n.includes('cake') || n.includes('sandwich') ||
    n.includes('crunch') || n.includes('lemon') || n.includes('banana') ||
    n.includes('simple square') || n.includes('poppyseed')
  ) return 'food'
  if (n.includes('250g') || n.includes('750g') || n.includes('blend')) return 'retail'
  return 'other'
}

function getItemIcon(name: string) {
  const n = name.toLowerCase()
  // Specific icons per item type
  if (n.includes('muffin') || n.includes('banana')) return CakeSlice
  if (n.includes('croissant')) return Croissant
  if (n.includes('brownie') || n.includes('cake')) return CakeSlice
  if (n.includes('cookie') || n.includes('crunch') || n.includes('simple square')) return Cookie
  if (n.includes('sandwich')) return Sandwich
  if (n.includes('lemon') || n.includes('poppyseed')) return CakeSlice
  if (n.includes('still') || n.includes('sparkling') || n.includes('water')) return GlassWater
  if (n.includes('iced') || n.includes('cold brew')) return Snowflake
  if (n.includes('tea')) return Coffee
  if (n.includes('matcha')) return Leaf
  if (n.includes('250g') || n.includes('750g')) return ShoppingBag
  if (categoriseItem(name) === 'coffee') return Coffee
  return UtensilsCrossed
}

export function PredictedOutput({
  items,
  coverage,
}: {
  items: ForecastItem[]
  coverage?: Forecast['forecastCoverage']
}) {
  const [filter, setFilter] = useState('All')
  const filtered = items.filter(item => {
    const kind = categoriseItem(item.itemName)
    if (filter === 'Drinks') return ['coffee', 'water', 'cold_drink'].includes(kind)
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
          {planned.map((item) => (
            <ItemCard
              key={item.itemName}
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
  peak,
  itemName,
  predictedQty,
  confidence,
  showNote = false,
}: {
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
      <ProductArt name={itemName} />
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

export function ProductArt({ name }: { name: string }) {
  const match = name.toLowerCase().match(/^(flat white|latte|cappuccino|americano|croissant|(?:blueberry )?muffin)\b/)
  const Icon = getItemIcon(name)
  return match
    ? <img alt="" width={40} height={40} src={'/art/' + match[1].replace('blueberry ', '').replace(' ', '-') + '.webp'} />
    : <Icon className="size-10 p-1.5 text-muted" />
}
