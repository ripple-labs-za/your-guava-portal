import { useState } from 'react'
import { ProductArt } from '@/components/ui/ProductArt'
import { menuProduct } from '@/lib/menuProduct'
import type { ComboItem, PeriodId } from './report'

interface Props {
  combos: ComboItem[]
  period: PeriodId
  sample: string | null
}

function isFoodDrinkPair({ pair }: ComboItem) {
  const kinds = pair.map(item => menuProduct(item).kind)
  return kinds.includes('food') && kinds.includes('drink')
}

export function PairRanking({ combos, period, sample }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [selection, setSelection] = useState<number | null>(null)
  const ranked = [...combos].sort((a,b) => b.count - a.count)
  const first = ranked.slice(0, 6).findIndex(isFoodDrinkPair)
  const index = selection ?? Math.max(first, 0)
  const focus = ranked[index]
  const best = Math.max(1, ranked[0].count)
  const visible = expanded ? ranked : ranked.slice(0,6)
  const suggestion = isFoodDrinkPair(focus)
    ? 'Try showing these together at the counter. Compare orders again before offering a discount.'
    : 'Select a pair to compare what customers ordered together.'
  return (
    <section aria-label="Pair analysis">
      <h2 className="text-xl font-semibold mb-4">Frequently Bought Together</h2>
      {sample && <p className="text-muted text-sm mb-4">{sample}</p>}
      <div className="pair-grid">
        <div className="rounded-2xl bg-surface px-4 sm:px-6 pt-5 pb-2">
          <div className="flex justify-between text-muted text-xs mb-3">
            <span>Pair</span><span>Times sold together</span>
          </div>
          <ol>
            {visible.map(({ pair, count }, i) => (
              <li key={JSON.stringify(pair)} className="border-t">
                <button type="button" className="pair-line" aria-pressed={i === index}
                  aria-controls="pair-detail" onClick={() => setSelection(i)}>
                  <span className="pair-mini" aria-hidden="true">
                    {pair.map((name, j) => <ProductArt key={j} name={name} size={38} />)}
                  </span>
                  <span>{pair.join(' + ')}</span>
                  <i aria-hidden="true"><span style={{ width: (100 * count / best) + '%' }} /></i>
                  <strong>{count.toLocaleString('en-ZA')}</strong>
                </button>
                {index === i && (
                  <div className="pair-inline">
                    <div aria-hidden="true">
                      <ProductArt name={pair[0]} size={80} />
                      <span>+</span>
                      <ProductArt name={pair[1]} size={80} />
                    </div>
                    <p>{count.toLocaleString('en-ZA')} shared orders in {parseInt(period)} days</p>
                    {isFoodDrinkPair(focus) && <p>{suggestion}</p>}
                  </div>
                )}
              </li>
            ))}
          </ol>
          {ranked.length > 6 && <button type="button" aria-expanded={expanded}
            className="w-full min-h-12 text-brand font-medium text-sm"
            onClick={() => { setExpanded(!expanded); if (index >= 6) setSelection(0) }}>
            {expanded ? 'Show top 6' : 'Show all ' + ranked.length + ' pairs'}
          </button>}
        </div>
        <aside id="pair-detail" aria-live="polite" className="hidden md:block rounded-2xl bg-surface p-6">
          <h3 className="font-semibold">{selection === null && first >= 0 ? 'Food and drink pairing' : 'Pair details'}</h3>
          <div className="pair-stage">
            <ProductArt name={focus.pair[0]} size={150} />
            <span aria-hidden="true">+</span>
            <ProductArt name={focus.pair[1]} size={150} />
          </div>
          <p className="font-semibold text-2xl break-words">{focus.pair[0]} <span>+</span> {focus.pair[1]}</p>
          <p className="mt-2">{focus.count.toLocaleString('en-ZA')} shared orders in {parseInt(period)} days</p>
          <p className="text-muted mt-5 pt-4 border-t text-sm">{suggestion}</p>
        </aside>
      </div>
    </section>
  )
}
