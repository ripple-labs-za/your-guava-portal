import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { mockForecast } from '@/test/mocks/api'
import { DayPlanner } from './DayPlanner'
import { newLine, handoff, quantity } from './prepPlan'
import type { Forecast } from '@/types'

const user = { id: 'owner', orgId: 'org', activeCafeId: 'first' }
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user }) }))

const first: Forecast = {
  ...mockForecast, _id: 'day-1', dateKey: '2030-05-01',
  items: [{ itemName: 'Croissant', predictedQty: 20 }, { itemName: 'Latte', predictedQty: 1 }],
}
const second: Forecast = { ...first, _id: 'day-2', dateKey: '2030-05-02' }
const props = { days: [first, second], selected: first, select: vi.fn() }
const buy = { ...newLine('Croissant'), buy: true, target: '30', stock: '8', incoming: '5', pack: '6' }

describe('daily planning', () => {
  beforeEach(() => { localStorage.clear(); user.activeCafeId = 'first' })

  it('rounds the shortfall up to whole packs and never generates a negative order', () => {
    expect(quantity(buy)).toEqual({ units: 18, packs: 3 })
    expect(quantity({ ...buy, stock: '50' })).toEqual({ units: 0, packs: 0 })
    expect(handoff('Friday', [buy], true)).toContain('18 × Croissant (3 × 6)')
  })

  it('requires explicit counts even when other lines are ready', () => {
    for (const bad of [{ stock: '' }, { incoming: '' }, { stock: '-2' }, { pack: '0' }, { target: '1.5' }]) {
      expect(handoff('Friday', [buy, { ...buy, ...bad }], true)).toBe('')
    }
    expect(quantity({ ...buy, stock: '0', incoming: '0' })?.packs).toBe(5)
  })

  it('scopes quantities to the user, café and date and keeps them when demand changes', () => {
    const { rerender } = render(<DayPlanner {...props} />)
    fireEvent.click(screen.getByText('Add food (1)'))
    const target = () => screen.queryByLabelText('Prep for Croissant')
    expect(target()).toHaveValue('20')
    fireEvent.change(target()!, { target: { value: '26' } })
    rerender(<DayPlanner {...props} selected={second} />)
    expect(target()).toBeNull()
    user.activeCafeId = 'other'
    rerender(<DayPlanner {...props} />)
    expect(target()).toBeNull()
    user.activeCafeId = 'first'
    rerender(<DayPlanner {...props} selected={{ ...first, items: [{ itemName: 'Croissant', predictedQty: 23 }] }} />)
    expect(target()).toHaveValue('26')
    expect(screen.getByText(/Check updated forecast/)).toBeVisible()
    fireEvent.click(screen.getByLabelText('Prepared Croissant'))
    expect(screen.getByText('No prep remaining.')).toBeVisible()
  })

  it('keeps infrequent sellers manual and never offers to order them without counts', () => {
    render(<DayPlanner {...props} />)
    fireEvent.click(screen.getByLabelText('Add to plan Latte'))
    expect(screen.getByLabelText('Prep for Latte')).toHaveValue('')
    fireEvent.click(screen.getByLabelText('Buy instead for Latte'))
    expect(screen.getByText('Generate order')).toBeDisabled()
  })

  it('accepts custom items without forecast history and blocks prep on closed days', () => {
    const { rerender } = render(<DayPlanner {...props} selected={{ ...first, availability: { status: 'insufficient_data' } }} />)
    expect(screen.queryByText('Croissant')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Brioche' } })
    fireEvent.click(screen.getByText('Add'))
    expect(screen.getByLabelText('Prep for Brioche')).toBeVisible()
    rerender(<DayPlanner {...props} selected={{ ...second, availability: { status: 'closed' } }} />)
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('prunes every saved plan dated before yesterday, for any user or café, and keeps the rest', () => {
    const prep = (cafe: string, who: string, date: string) => ['guava:prep:v1', 'org', cafe, who, date].join(':')
    const draft = JSON.stringify([newLine('Croissant')])
    const keep = [prep('first', 'owner', '2030-04-30'), prep('other', 'manager', '2030-05-03'), 'your-guava:improvement-draft:v1:owner']
    const drop = [prep('first', 'owner', '2030-04-29'), prep('other', 'manager', '2030-03-01')]
    for (const key of [...keep, ...drop]) localStorage.setItem(key, draft)
    render(<DayPlanner {...props} />)
    expect(keep.filter(key => localStorage.getItem(key) === null)).toEqual([])
    expect(drop.filter(key => localStorage.getItem(key) !== null)).toEqual([])
  })

  it('says where a forecast line started once the day no longer suggests it', () => {
    const { rerender } = render(<DayPlanner {...props} />)
    fireEvent.click(screen.getByText('Add food (1)'))
    expect(screen.getByText('Forecast 20')).toBeVisible()
    rerender(<DayPlanner {...props} selected={{ ...first, trainingData: { weeksWithSales: 8, staleDays: 31, transactionCount: 100 } }} />)
    expect(screen.getByText('From forecast 20 when added')).toBeVisible()
    expect(screen.queryByText(/Manual quantity/)).toBeNull()
    expect(screen.queryByText(/Check updated forecast/)).toBeNull()
  })

  it('suppresses stale suggestions and preserves manual use', () => {
    render(<DayPlanner {...props} selected={{ ...first, trainingData: { weeksWithSales: 8, staleDays: 31, transactionCount: 100 } }} />)
    expect(screen.queryByText('Croissant')).toBeNull()
    expect(screen.getByRole('searchbox')).toBeVisible()
  })
})
