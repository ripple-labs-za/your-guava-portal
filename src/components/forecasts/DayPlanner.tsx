import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { forecastDateKey, parseDateOnly } from '@/lib/date'
import { isOccasionalSeller } from '@/lib/forecastItems'
import { menuProduct } from '@/lib/menuProduct'
import type { Forecast } from '@/types'
import { Button } from '@/components/ui/button'
import { ProductArt } from '@/components/ui/ProductArt'
import { Check, Plus } from '@/components/ui/glyphs'
import { dayAvailability, formatTrainingDate } from './PlanStates'
import { PlanLine } from './PlanLine'
import { loadDraft, saveDraft, pruneDrafts, newLine, quantity, handoff, type Line } from './prepPlan'

type Props = { days: Forecast[], selected: Forecast, select: (id: string) => void }

export function DayPlanner({ days, selected, select }: Props) {
  const { user } = useAuth()
  const key = user?.activeCafeId && user.id && user.orgId
    ? ['guava:prep:v1', user.orgId, user.activeCafeId, user.id, forecastDateKey(selected).slice(0, 10)].join(':') : ''
  // The week starts at the café's own today, which the device clock may not match.
  const todayKey = days[0] ? forecastDateKey(days[0]).slice(0, 10) : ''
  useEffect(() => { pruneDrafts(todayKey) }, [todayKey])
  return (
    <section className="space-y-4" aria-label="Daily work plan">
      <div className="flex rounded-2xl p-1 bg-surface" role="group" aria-label="Choose a planning day">
        {days.map(day => {
          const date = parseDateOnly(forecastDateKey(day))
          return (
            <button type="button" key={day._id} aria-pressed={day === selected}
              aria-label={date.toLocaleDateString('en-ZA', {dateStyle:'full'})}
              className="flex-1 py-2 min-w-0 text-xs sm:text-sm rounded-xl text-muted aria-pressed:text-canvas aria-pressed:bg-guava-green"
              onClick={() => select(day._id)}>
              {date.toLocaleDateString('en-ZA', { weekday: 'short' })}
              <span className="block text-lg font-semibold">{date.getDate()}</span>
            </button>
          )
        })}
      </div>
      {dayAvailability(selected) === 'closed'
        ? <p className="text-muted">No prep scheduled for this closed day.</p>
        : <PlanSheet key={key || selected._id} day={selected} storageKey={key} />}
    </section>
  )
}

function PlanSheet({ day, storageKey }: { day: Forecast, storageKey: string }) {
  const finder = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLHeadingElement>(null)
  const [lines, setLines] = useState(() => loadDraft(storageKey))
  const [saved, setSaved] = useState<boolean | null>(null)
  const [search, setSearch] = useState('')
  const [buy, setBuy] = useState(false)
  const [preview, setPreview] = useState(false)
  const [copied, setCopied] = useState('')
  const date = parseDateOnly(forecastDateKey(day)).toLocaleDateString('en-ZA',
    { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
  const stale = (day.trainingData?.staleDays ?? 0) > 30
  const items = dayAvailability(day) === 'ready' && !stale
    ? [...day.items].sort((a, b) => b.predictedQty - a.predictedQty) : []
  const last = day.trainingData?.latestSaleDate ?? day.trainingData?.lastTransactionDate
  const coverage = day.forecastCoverage
  const matches = (name: string) => name.trim().toLowerCase()
  const included = (name: string) => lines.some(line => matches(line.name) === matches(name))
  const visible = items.filter(i => matches(i.itemName).includes(matches(search)))
  const food = items.filter(i => !included(i.itemName) && !isOccasionalSeller(i)
    && menuProduct(i.itemName).kind === 'food' && i.predictedQty > 0)
  const tasks = lines.filter(line => line.buy === buy)
  const ready = tasks.filter(line => line.done).length
  const message = handoff(date, lines, buy)
  const incomplete = tasks.some(line => !quantity(line))
  const weather = day.signals?.weather
  function update(next: Line[]) {
    setLines(next)
    setSaved(saveDraft(storageKey, next))
    setPreview(false)
    setCopied('')
  }
  function add(next: Line[]) {
    const unique = new Map(next.map(line => [matches(line.name), line]))
    update([...unique.values(), ...lines])
    setBuy(false)
    setSearch('')
  }
  function showOrders(value: boolean) {
    setBuy(value)
    setPreview(false)
    setCopied('')
  }
  const name = search.trim()
  return (
    <div className="work-plan grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4 items-start">
      <div className="bg-surface rounded-2xl p-4 sm:p-6 min-w-0">
        <h2 className="font-semibold text-xl">{date}</h2>
        <div className="flex gap-x-3 flex-wrap text-sm text-muted mt-1">
          {weather?.available && <span>{weather.condition} {weather.maxTemp != null && Math.round(weather.maxTemp) + '°'}</span>}
          {day.signals?.events?.map(event => <span className="text-brand" key={event.name}>{event.name}</span>)}
          {last && <span>Sales to {formatTrainingDate(last)}</span>}
        </div>
        <div className="flex items-center justify-between gap-2 mt-4 mb-3 flex-wrap">
          <h3 className="font-semibold">{items.length ? 'Expected sales' : 'Manual plan'}</h3>
          {food.length > 0 && <Button variant="secondary" onClick={() => add(food.map(i => newLine(i.itemName, i)))}>
            <Plus /> Add food ({food.length})
          </Button>}
        </div>
        {!items.length && <p className="text-sm text-muted mb-3">{stale
          ? 'Sales are out of date. Enter quantities manually or import newer sales.'
          : 'Add products by name while the forecast builds.'}</p>}
        {coverage && coverage.storedItemCount < coverage.itemCount && (
          <p className="text-sm text-muted mb-3">Showing {coverage.storedItemCount} of {coverage.itemCount} products. Add others by name.</p>
        )}
        <form className="flex gap-2" onSubmit={e => {
          e.preventDefault()
          if (name && !included(name)) {
            const item = items.find(i => matches(i.itemName) === matches(name))
            add([newLine(item?.itemName ?? name, item)])
          }
        }}>
          <input ref={finder} type="search" maxLength={120} value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Find or add a product" aria-label="Find or add a product"
            className="flex-1 min-w-0 rounded-xl px-3 bg-surface-2 min-h-11" />
          {name && <Button type="submit" variant="outline" disabled={included(name)}>Add</Button>}
        </form>
        {lines.length > 0 && <button type="button" className="plan-shortcut lg:hidden min-h-11 text-guava-green text-sm font-semibold"
          onClick={() => { sheet.current?.focus({preventScroll:true}); sheet.current?.scrollIntoView({ block: 'start' }) }}>
          <span>View day plan ({lines.length}) ↓</span>
          <span>{saved === false ? 'Unsaved' : 'In this browser'}</span>
        </button>}
        <div className="max-h-72 lg:max-h-[30rem] overflow-y-auto mt-2">
          {visible.map(item => {
            const added = included(item.itemName)
            const rare = isOccasionalSeller(item)
            return (
              <button type="button" key={item.itemName} disabled={added}
                aria-label={(added ? 'In plan ' : 'Add to plan ') + item.itemName}
                className="flex items-center gap-3 text-left w-full border-b last:border-0 py-2 min-h-14 hover:bg-surface-2"
                onClick={() => add([newLine(item.itemName, item)])}>
                <ProductArt name={item.itemName} size={36} />
                <span className="flex-1 text-sm font-medium min-w-0 break-words">{item.itemName}
                  {(rare || item.confidence === 'low') && <span className="block text-xs text-muted">
                    {rare ? 'Occasional sale' : 'Low confidence'}</span>}
                </span>
                {!rare && <strong className="tabular-nums">{item.predictedQty}</strong>}
                {added ? <Check className="text-guava-green size-5" /> : <Plus className="text-brand size-5" />}
              </button>
            )
          })}
        </div>
      </div>
      <div className="bg-surface rounded-2xl p-4 sm:p-6 min-w-0">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 ref={sheet} tabIndex={-1} className="font-semibold text-xl scroll-mt-24">Day plan</h2>
          <span className="text-xs text-muted" role="status">{saved === false ? 'Unsaved · Keep this page open'
            : lines.length ? 'Saved in this browser' : 'Private to this browser'}</span>
        </div>
        <div className="plan-modes mt-4 flex bg-surface-2 rounded-xl p-1">
          {['Prep', 'Order'].map((label, i) => (
            <button type="button" key={label} aria-pressed={buy === !!i}
              className="flex-1 text-sm min-h-11 rounded-lg text-muted aria-pressed:bg-surface aria-pressed:text-guava-green font-semibold"
              onClick={() => showOrders(!!i)}>
              {label} · {lines.filter(l => l.buy === !!i).length}
            </button>
          ))}
        </div>
        {!tasks.length ? (
          <div className="py-7 text-center">
            <div className="flex justify-center mb-3" aria-hidden="true">
              <img className="work-illustration" width="620" height="620" alt=""
                src={buy ? '/art/studio/order.webp' : '/art/studio/prep.webp'} />
            </div>
            <h3 className="font-semibold">{buy ? 'Build a draft order' : 'What are we making?'}</h3>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{buy
              ? 'Add a product to Prep, then choose Buy instead for finished goods.'
              : 'Add products, set your quantities and copy the list for the kitchen.'}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap justify-between items-center gap-2 mt-4">
              <p className="text-sm text-muted">{buy ? 'Finished goods · Nothing sent' : ready + ' of ' + tasks.length + ' ready'}</p>
              <Button disabled={!message} onClick={() => setPreview(!preview)} aria-expanded={preview}>
                {preview ? 'Close preview' : buy ? 'Generate order' : 'Kitchen list'}
              </Button>
            </div>
            {!buy && (
              <progress className="kitchen-progress" value={ready} max={tasks.length} aria-label="Prep complete" />
            )}
            {buy && <p className="mt-2 text-xs text-muted">Count usable units and deliveries due before service. Pack size is units per pack.</p>}
            {!message && <p className="mt-2 text-sm text-muted">{incomplete ? 'Complete the quantities below.'
              : buy ? 'No extra stock needed.' : 'No prep remaining.'}</p>}
            {preview && <div className="mt-3 space-y-2">
              <textarea readOnly value={message} aria-label="Plan preview" rows={5}
                className="w-full rounded-xl bg-surface-2 p-3" onFocus={e => e.target.select()} />
              <Button variant="outline" onClick={async () => {
                try { await navigator.clipboard.writeText(message); setCopied('Copied') }
                catch { setCopied('Select the text above to copy it.') }
              }}>Copy text</Button> <span className="text-sm text-muted" role="status">{copied}</span>
            </div>}
            <button type="button" className="back-to-sales" onClick={() => {
              finder.current?.focus({ preventScroll: true })
              finder.current?.scrollIntoView({ block: 'center' })
            }}>↑ Back to products</button>
            <ul>{tasks.map(line => {
              const match = items.find(i => i.itemName === line.name)
              return <PlanLine key={line.name} line={line}
                current={match && !isOccasionalSeller(match) ? match.predictedQty : undefined}
                remove={() => update(lines.filter(l => l !== line))}
                change={next => {
                  update(lines.map(l => l === line ? next : l))
                  if (next.buy !== line.buy) showOrders(next.buy)
                }} />
            })}</ul>
          </>
        )}
      </div>
    </div>
  )
}
