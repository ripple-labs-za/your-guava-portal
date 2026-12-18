import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { mockForecast } from '@/test/mocks/api'
import type { Forecast } from '@/types'
import { WeekPicker } from './WeekPicker'

function day(id: string, qty: number): Forecast {
  return { ...mockForecast, _id: id, date: id, dateKey: id,
    items: [{ ...mockForecast.items[0], itemName: 'Flat White', predictedQty: qty, baseQty: qty }],
    totalPredictedRevenue: 30 * qty }
}

describe('Planning day picker', () => {
  const first = day('2026-12-18', 38)
  const peak = day('2026-12-19', 49)

  it('opens the selected date and only shows a change when both dates have forecasts', () => {
    const open = vi.fn()
    render(<WeekPicker days={[first, peak]} peak={peak} open={open} />)
    const bars = within(screen.getByRole('group', { name: 'Daily revenue forecast' })).getAllByRole('button')
    expect(bars[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('+11')).toBeVisible()
    fireEvent.click(bars[0])
    expect(bars[0]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('+11')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /open forecast details/i }))
    expect(open).toHaveBeenCalledWith(first._id)
  })

  it('keeps closed days out of item comparisons and explains the closure', () => {
    const closed: Forecast = { ...first, availability: { status: 'closed', reason: 'Closed for the day' } }
    render(<WeekPicker days={[closed, peak]} peak={peak} open={vi.fn()} />)
    expect(screen.queryByText('+11')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /closed/i }))
    expect(screen.getByText('Closed for the day')).toBeVisible()
    expect(screen.queryByText('Flat White')).toBeNull()
  })
})
