import { Button } from '@/components/ui/button'
import { ProductArt } from '@/components/ui/ProductArt'
import { X } from '@/components/ui/glyphs'
import { quantity, type Line } from './prepPlan'

const fields = { target: 'Target', stock: 'Usable', incoming: 'Due in', pack: 'Pack size' }

export function PlanLine({ line, current, change, remove }: {
  line: Line
  current?: number
  change: (next: Line) => void
  remove: () => void
}) {
  const amount = quantity(line)
  function field(key: keyof typeof fields) {
    const label = key === 'target' && !line.buy ? 'Prep' : fields[key]
    return (
      <label className="text-xs text-muted min-w-0">
        {label}
        <input inputMode="numeric" autoComplete="off" aria-label={label + ' for ' + line.name}
          className="mt-1 block text-base rounded-xl bg-surface-2 text-text w-full text-center font-medium tabular-nums min-h-11"
          value={line[key]} placeholder="–"
          onChange={e => {
            if (/^\d{0,5}$/.test(e.target.value)) change({ ...line, [key]: e.target.value, done: false })
          }} />
      </label>
    )
  }
  return (
    <li className="py-4 border-b last:border-0 space-y-3">
      <div className="flex items-center gap-2">
        <ProductArt name={line.name} size={36} />
        <div className="flex-1 min-w-0 break-words">
          <h4 className="font-semibold text-sm">{line.name}</h4>
          <p className="text-xs text-muted">
            {current != null ? 'Forecast ' + current
              : line.demand != null ? 'From forecast ' + line.demand + ' when added' : 'Manual quantity'}
            {current != null && line.demand != null && current !== line.demand
              && <span className="text-brand"> · Check updated forecast</span>}
          </p>
        </div>
        <button type="button" className="min-h-11 text-brand text-sm px-1"
          aria-label={(line.buy ? 'Switch to prep for ' : 'Buy instead for ') + line.name}
          onClick={() => change({ ...line, buy: !line.buy, done: false })}>
          {line.buy ? 'Prep instead' : 'Buy instead'}
        </button>
        <Button type="button" variant="ghost" size="icon" aria-label={'Remove ' + line.name} onClick={remove}><X /></Button>
      </div>
      {line.buy ? (
        <>
          <div className="grid grid-cols-4 gap-2">
            {field('target')}{field('stock')}{field('incoming')}{field('pack')}
          </div>
          <p className="text-sm font-medium text-guava-green" aria-live="polite">
            {!amount ? 'Enter all counts, including zeros, and a pack size above zero.'
              : !amount.packs ? 'Already covered'
              : 'Order ' + amount.packs + (amount.packs === 1 ? ' pack' : ' packs') + ' · ' + amount.units + ' units'}
          </p>
        </>
      ) : (
        <div className="flex items-end justify-between gap-3">
          <div className="w-24">{field('target')}</div>
          <label className="flex items-center min-h-11 gap-2 text-sm cursor-pointer">
            <input type="checkbox" className="size-5 accent-guava-green" checked={line.done}
              aria-label={'Prepared ' + line.name} disabled={!amount?.units}
              onChange={() => change({ ...line, done: !line.done })} />
            {line.done ? 'Ready' : 'Mark ready'}
          </label>
        </div>
      )}
    </li>
  )
}
