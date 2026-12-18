import type { ForecastItem } from '@/types'
import { isOccasionalSeller } from '@/lib/forecastItems'

export type Line = {
  name: string
  demand: number | null
  target: string
  stock: string
  incoming: string
  pack: string
  buy: boolean
  done: boolean
}

export function newLine(name: string, item?: ForecastItem): Line {
  const demand = item && !isOccasionalSeller(item) ? item.predictedQty : null
  return { name, demand, target: demand == null ? '' : String(demand),
    stock: '', incoming: '', pack: '', buy: false, done: false }
}

function count(value: string) {
  return /^\d{1,5}$/.test(value) ? Number(value) : null
}

export function quantity(line: Line) {
  const target = count(line.target)
  if (target == null) return null
  if (!line.buy) return { units: target, packs: 0 }
  const stock = count(line.stock)
  const incoming = count(line.incoming)
  const pack = count(line.pack)
  if (stock == null || incoming == null || !pack) return null
  const packs = Math.ceil(Math.max(0, target - stock - incoming) / pack)
  return { units: packs * pack, packs }
}

export function handoff(date: string, lines: Line[], buy: boolean) {
  const rows = lines.filter(line => line.buy === buy && (buy || !line.done))
  if (rows.some(row => !quantity(row))) return ''
  const tasks = rows.flatMap(row => {
    const qty = quantity(row)
    if (!qty?.units) return []
    const detail = buy ? ' (' + qty.packs + ' × ' + row.pack + ')' : ''
    return [qty.units + ' × ' + row.name.replace(/[\r\n]+/g, ' ') + detail]
  })
  if (!tasks.length) return ''
  return [(buy ? 'Draft order' : 'Prep remaining') + ' · ' + date, ...tasks].join('\n')
}

function valid(row: Line) {
  return row && typeof row.name === 'string' && !!row.name.trim() && row.name.length <= 200
    && [row.stock, row.incoming, row.pack, row.target].every(v => typeof v === 'string' && /^\d{0,5}$/.test(v))
    && (row.demand === null || Number.isFinite(row.demand))
    && typeof row.buy === 'boolean' && typeof row.done === 'boolean'
}

export function loadDraft(key: string): Line[] {
  if (!key) return []
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) && list.every(valid) ? list : []
  } catch { return [] }
}

export const DRAFT_PREFIX = 'guava:prep:v1:'

// Plans are kept through sign-out (a shared shop tablet mustn't lose the day's plan), so past days are pruned here
// instead: every user's and café's plan dated before yesterday, counted on the café's calendar from its today key.
export function pruneDrafts(todayKey: string) {
  const today = /^\d{4}-\d{2}-\d{2}$/.test(todayKey) ? new Date(todayKey + 'T00:00:00Z') : null
  if (!today || Number.isNaN(today.getTime())) return
  const yesterday = new Date(today.getTime() - 86400000).toISOString().slice(0, 10)
  try {
    for (const stored of Object.keys(localStorage)) {
      if (!stored.startsWith(DRAFT_PREFIX)) continue
      const date = stored.slice(stored.lastIndexOf(':') + 1)
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date < yesterday) localStorage.removeItem(stored)
    }
  } catch { /* storage unavailable: nothing to prune */ }
}

export function saveDraft(key: string, lines: Line[]) {
  if (!key) return false
  try {
    if (lines.length) localStorage.setItem(key, JSON.stringify(lines))
    else localStorage.removeItem(key)
    return true
  } catch { return false }
}
