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

export function saveDraft(key: string, lines: Line[]) {
  if (!key) return false
  try {
    const prefix = key.slice(0, key.lastIndexOf(':') + 1)
    const expired = Date.now() - 14 * 86400000
    for (const stored of Object.keys(localStorage)) {
      if (stored.startsWith(prefix) && Date.parse(stored.slice(prefix.length)) < expired) localStorage.removeItem(stored)
    }
    if (lines.length) localStorage.setItem(key, JSON.stringify(lines))
    else localStorage.removeItem(key)
    return true
  } catch { return false }
}
