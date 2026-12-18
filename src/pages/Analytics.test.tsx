import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@/test/test-utils'
import userEvent from '@testing-library/user-event'
import Analytics from './Analytics'

// Mock assets
vi.mock('@/assets/logo.png', () => ({ default: 'logo.png' }))
vi.mock('@/assets/guava-icon.png', () => ({ default: 'icon.png' }))

// Mock recharts
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>()
  const fillFrom = (value: unknown) => {
    if (value && typeof value === 'object' && 'fill' in value) {
      return String((value as { fill?: unknown }).fill ?? '')
    }
    return ''
  }

  return {
    // The real container: how it sizes itself before layout is behaviour under test.
    ResponsiveContainer: actual.ResponsiveContainer,
    AreaChart: ({ children }: { children: React.ReactNode }) => (
      <svg data-testid="area-chart">{children}</svg>
    ),
    Area: () => <div data-testid="area" />,
    BarChart: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="bar-chart">{children}</div>
    ),
    Bar: ({ activeBar }: { activeBar?: unknown }) => (
      <div data-testid="bar" data-active-fill={fillFrom(activeBar)} />
    ),
    PieChart: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="pie-chart">{children}</div>
    ),
    Pie: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="pie">{children}</div>
    ),
    Cell: () => <div />,
    Tooltip: ({ cursor }: { cursor?: unknown }) => (
      <div data-testid="tooltip" data-cursor-fill={fillFrom(cursor)} />
    ),
    XAxis: () => <div />,
    YAxis: () => <div />,
    CartesianGrid: () => <div />,
  }
})

// Mock the api module. Partial: AuthProvider reads API_CONFIG_ERROR and
// isSessionRejection from it while rendering, and a factory that omits them
// makes vitest throw the moment one is touched.
const mockGet = vi.fn()
vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    refreshAccessToken: () => Promise.resolve('test-access-token'),
    default: {
      get: (...args: unknown[]) => mockGet(...args),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
      defaults: { baseURL: 'http://localhost:5000/api' },
    },
  }
})

describe('Analytics', () => {
  it('shows dashes in an unmeasured revenue window', async () => {
    mockGet.mockResolvedValue({ data: { data: [], summary: { totalRevenue: 0, avgDailyRevenue: 0, openDays: 0, trend: null } } })
    render(<Analytics />)
    await screen.findByText('No revenue data for this period')
    for (const label of ['Total Revenue', 'Avg Daily', 'Best Day']) {
      expect(screen.getByText(label).parentElement?.children[1]).toHaveTextContent('—')
    }
  })

  it('keeps measured zero revenue distinct from an empty window', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [{ date: '2026-11-01', revenue: 0, transactions: 1 }],
      summary: { totalRevenue: 0, avgDailyRevenue: 0, openDays: 1, trend: null, bestDay: { date: '2026-11-01', revenue: 0 } },
    } })
    render(<Analytics />)
    await screen.findByText('Daily Revenue')
    await waitFor(() => expect(screen.getByText('Total Revenue').parentElement?.children[1]).toHaveTextContent('R0'))
    expect(screen.queryByText('No revenue data for this period')).not.toBeInTheDocument()
  })

  const combinedWindow = { effectiveStartDay: '2026-08-21', effectiveEndDay: '2026-09-19', effectiveDays: 30,
    timezone: 'Africa/Johannesburg', days: 30 }
  const serveCombined = () => mockGet.mockImplementation((url: string) => {
    const responses: Record<string, unknown> = {
      revenue: { data: [{ date: '2026-09-10', revenue: 5000, transactions: 70 }],
        summary: { totalRevenue: 150000, avgDailyRevenue: 5000, bestDay: null, worstDay: null, trend: 0, openDays: 26 },
        meta: { ...combinedWindow, effectiveWindow: { startDate: '2026-08-21', endDate: '2026-09-19', days: 30, endReason: 'data_ends' },
          comparisonWindow: { startDate: '2026-07-22', endDate: '2026-08-20', days: 30 }, trendReason: null } },
      items: { items: [{ name: 'Latte', totalQty: 900, totalRevenue: 36000, avgPerDay: 34.6, trend: 4.2 },
        { name: 'Matcha', totalQty: 40, totalRevenue: 2000, avgPerDay: 1.5, trend: null, isNew: true }],
        meta: { ...combinedWindow, risingItems: [], decliningItems: [], newItems: [{ name: 'Matcha', currentQty: 40 }],
          moverFloor: { minAvgPerDay: 2, windowDays: 7, minQty: 14, eligibleCount: 1, busiestQty: 210 } } },
      heatmap: { heatmap: [{ dayOfWeek: 1, hour: 8, revenue: 900, transactions: 12, observedDays: 4, isOpen: true },
        { dayOfWeek: 0, hour: 8, revenue: 0, transactions: 0, observedDays: 0, isOpen: false }],
        meta: { ...combinedWindow, timeOfDay: { transactionsWithTime: 300, transactionsWithoutTime: 12 } } },
      customers: { insights: { avgTransactionValue: 68, avgItemsPerTransaction: 1.6,
        cashVsCardRatio: { cash: 20, card: 75, other: 5 }, tippingRate: 4, avgTip: 6, transactions: 2200,
        refunds: { count: 3, value: 190 }, paymentMethodCoverage: { known: 2100, unknown: 100 } }, meta: combinedWindow },
      combos: { data: [{ pair: ['Croissant', 'Latte'], count: 140 }],
        meta: { ...combinedWindow, truncated: true, basketsConsidered: 20000, maxBaskets: 20000, maxItemsPerBasket: 20 } },
    }
    const tab = Object.keys(responses).find((name) => url.includes(`/analytics/${name}`))
    return Promise.resolve({ data: tab ? responses[tab] : {} })
  })

  it('makes the Item Performance scroll region named and keyboard reachable', async () => {
    serveCombined()
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    const region = await screen.findByRole('region', { name: 'Item Performance' })
    expect(within(region).getByRole('table')).toBeInTheDocument()
    expect(region).toHaveAttribute('tabindex', '0')
    const stops: Element[] = []
    for (let index = 0; index < 40 && document.activeElement !== region; index++) {
      await userEvent.tab()
      if (document.activeElement) stops.push(document.activeElement)
    }
    expect(stops).toContain(region)
    expect(region).toHaveFocus()
  })

  it('offers full names for rising, declining and new movers on a phone', async () => {
    serveCombined()
    const base = mockGet.getMockImplementation()
    const names = ['Toasted Cheese and Tomato', 'Chocolate Brownie', 'New seasonal toasted sandwich']
    mockGet.mockImplementation(async (url: string, ...args: unknown[]) => {
      const response = await base?.(url, ...args)
      if (url.includes('/analytics/items')) {
        response.data.meta.risingItems = [{ name: names[0], trend: 12 }]
        response.data.meta.decliningItems = [{ name: names[1], trend: -12 }]
        response.data.meta.newItems = [{ name: names[2], currentQty: 30 }]
      }
      return response
    })
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    for (const name of names) expect(await screen.findByText(name)).toHaveAttribute('title', name)
  })

  it('shows every server window and caveat together across all five tabs', async () => {
    serveCombined()
    render(<Analytics />)
    expect(await screen.findByLabelText('Revenue comparison')).toHaveTextContent('21 Aug – 19 Sep vs 22 Jul – 20 Aug')
    expect(screen.getByText(/your data ends 19 Sep/)).toBeInTheDocument()
    expect(screen.getByText(/across 26 open days/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    expect(await screen.findByText(/new in the last 7 days/i)).toBeInTheDocument()
    expect(screen.getByText(/40 sold · new/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Heatmap' }))
    expect(await screen.findByText(/12 sales in this window came from exports with dates but no times/i)).toBeInTheDocument()
    expect(document.querySelectorAll('[data-closed="true"]').length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('tab', { name: 'Customers' }))
    expect(await screen.findByText(/3 refunds \(R190,00\) not counted as sales/i)).toBeInTheDocument()
    expect(screen.getByText(/100 sales have no payment method/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Combos' }))
    expect(await screen.findByText(/most recent 20\s000 baskets/)).toBeInTheDocument()
  })

  it.each(['21 Aug – 19 Sep', '22 Jul – 20 Aug'])(
    'keeps the comparison range %s inside its own non-wrapping element',
    async (range) => {
      serveCombined()
      render(<Analytics />)
      const comparison = await screen.findByRole('group', { name: 'Revenue comparison' })
      expect(within(comparison).getByText(range)).toHaveClass('whitespace-nowrap')
    }
  )

  it('renders all five tabs in all three windows without console warnings or errors', async () => {
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    try {
      serveCombined()
      render(<Analytics />)
      for (const period of [7, 30, 90]) {
        await userEvent.click(screen.getByRole('button', { name: `Last ${period} days` }))
        for (const tab of ['Revenue', 'Items', 'Heatmap', 'Customers', 'Combos']) {
          await userEvent.click(screen.getByRole('tab', { name: tab }))
          await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith(expect.stringContaining(`/analytics/${tab.toLowerCase()}`), expect.anything()))
        }
        await screen.findByText(/most recent 20\s000 baskets/)
      }
      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
      error.mockRestore()
    }
  })

  it('uses shared refusal copy and the server Retry-After rather than a fixed delay', async () => {
    mockGet.mockRejectedValue({ response: { status: 429, headers: { 'retry-after': '20' },
      data: { code: 'ANALYTICS_RATE_LIMITED', message: 'Performance is refreshing too often. Wait a moment, then try again.' } } })
    render(<Analytics />)
    expect(await screen.findByText(/refreshing too often/i)).toBeInTheDocument()
    expect(screen.getByText(/try again in 20 seconds/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeDisabled()
  })

  it('keeps server day labels on 18 Oct in a New York browser and names the cafe zone', async () => {
    const original = Date.prototype.toLocaleDateString
    const localDate = vi
      .spyOn(Date.prototype, 'toLocaleDateString')
      .mockImplementation(function (this: Date, locales, options) {
        return original.call(this, locales, {
          ...options,
          timeZone: 'America/New_York',
        })
      })
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/revenue')
          ? {
              data: [{ date: '2026-10-18', revenue: 40, transactions: 1 }],
              summary: {
                totalRevenue: 40,
                avgDailyRevenue: 40,
                bestDay: { date: '2026-10-18', revenue: 40 },
                worstDay: null,
                trend: null,
              },
              meta: {
                effectiveStartDay: '2026-10-18',
                effectiveEndDay: '2026-10-18',
                effectiveDays: 1,
                timezone: 'Europe/London',
              },
            }
          : {},
      })
    )
    try {
      render(<Analytics />)
      expect(await screen.findAllByText('18 Oct')).toHaveLength(2)
      expect(screen.getByRole('status')).toHaveTextContent(
        'Showing 18 Oct – 18 Oct · 1 day · Europe/London'
      )
      expect(screen.queryByText('17 Oct')).not.toBeInTheDocument()
    } finally {
      localDate.mockRestore()
    }
  })
  beforeEach(() => {
    window.history.replaceState({}, '', '/performance')
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('restores a bookmarked report with the right period after reload', async () => {
    window.history.replaceState({}, '', '/performance?view=combos&period=90d')
    mockGet.mockResolvedValue({ data: { data: [{ pair: ['Flat White', 'Brownie'], count: 21 }] } })
    render(<Analytics />)
    expect(screen.getByRole('tab', { name: 'Combos' })).toHaveAttribute('aria-selected','true')
    expect(screen.getByRole('button', { name: 'Last 90 days' })).toHaveAttribute('aria-pressed','true')
    expect(await screen.findByText('Flat White + Brownie')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    expect(window.location.search).toBe('?view=combos&period=7d')
  })

  it('renders revenue tab by default', () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)
    expect(screen.getByText('Revenue')).toBeInTheDocument()
    expect(screen.getByText('Items')).toBeInTheDocument()
    expect(screen.getByText('Heatmap')).toBeInTheDocument()
    expect(screen.getByText('Customers')).toBeInTheDocument()
    expect(screen.getByText('Combos')).toBeInTheDocument()
  })

  it('switches between tabs', async () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)

    const itemsTab = screen.getByRole('tab', { name: 'Items' })
    await userEvent.click(itemsTab)

    await waitFor(() => {
      expect(itemsTab.className).toContain('text-guava-red')
    })
  })

  it('shows revenue chart with data', async () => {
    // New envelope shape: summary at top-level AND inside meta
    const revenueData = {
      data: [
        { date: '2026-03-01', revenue: 5000, transactions: 50 },
        { date: '2026-03-02', revenue: 6000, transactions: 60 },
      ],
      summary: {
        totalRevenue: 11000,
        avgDailyRevenue: 5500,
        bestDay: { date: '2026-03-02', revenue: 6000 },
        worstDay: { date: '2026-03-01', revenue: 5000 },
        trend: 5.2,
      },
      meta: {
        startDate: '2026-03-01',
        endDate: '2026-03-02',
        period: 'daily',
        summary: {
          totalRevenue: 11000,
          avgDailyRevenue: 5500,
          bestDay: { date: '2026-03-02', revenue: 6000 },
          worstDay: { date: '2026-03-01', revenue: 5000 },
          trend: 5.2,
        },
      },
    }

    mockGet.mockImplementation((url: string) => {
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: revenueData })
    })

    render(<Analytics />)

    await waitFor(() => {
      expect(screen.getByText('Daily Revenue')).toBeInTheDocument()
    })

    expect(screen.getByText('Total Revenue')).toBeInTheDocument()
    // Verify total revenue is displayed (formatted with locale)
    expect(
      screen.getByText(
        (text) =>
          text.includes('11') && text.includes('000') && text.startsWith('R')
      )
    ).toBeInTheDocument()
  })

  it('shows loading state', () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)

    // Should show skeleton loading while waiting
    const skeletons = document.querySelectorAll('.skeleton')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('shows item performance table', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 200,
                totalRevenue: 8000,
                avgPerDay: 10,
                trend: 5.0,
              },
              {
                name: 'Long White',
                totalQty: 180,
                totalRevenue: 8500,
                avgPerDay: 9,
                trend: -2.0,
              },
            ],
            meta: {
              startDate: null,
              endDate: null,
              risingItems: [{ name: 'Flat White', trend: 5.0 }],
              decliningItems: [{ name: 'Long White', trend: -2.0 }],
            },
          },
        })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    // Click Items tab
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))

    await waitFor(() => {
      expect(screen.getByText('Item Performance')).toBeInTheDocument()
    })

    expect(screen.getAllByText('Flat White').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Long White').length).toBeGreaterThan(0)
    const ranking = within(screen.getByRole('group', { name: 'Rank items by' }))
    const report = within(screen.getByRole('region', { name: 'Item Performance' }))
    expect(report.getAllByRole('row')[1]).toHaveTextContent('Flat White')
    await userEvent.click(ranking.getByRole('button', { name: 'Revenue' }))
    expect(report.getAllByRole('row')[1]).toHaveTextContent('Long White')
    await userEvent.click(ranking.getByRole('button', { name: 'Units' }))
    expect(report.getAllByRole('row')[1]).toHaveTextContent('Flat White')
  })

  it('uses the active theme for hover styling on the item bar chart', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 200,
                totalRevenue: 8000,
                avgPerDay: 10,
                trend: 5.0,
              },
              {
                name: 'Long White',
                totalQty: 180,
                totalRevenue: 7200,
                avgPerDay: 9,
                trend: -2.0,
              },
            ],
            meta: { startDate: null, endDate: null },
          },
        })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))

    await waitFor(() => {
      expect(screen.getByText('Top 10 Items by Quantity')).toBeInTheDocument()
    })

    expect(screen.getByTestId('tooltip')).toHaveAttribute(
      'data-cursor-fill',
      'var(--color-selected)'
    )
    expect(screen.getByTestId('bar')).toHaveAttribute(
      'data-active-fill',
      'var(--color-brand)'
    )
  })

  it('shows combos tab with data', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/combos')) {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              { pair: ['Flat White', 'Brownie'], count: 42 },
              { pair: ['Long White', 'Muffin'], count: 28 },
            ],
            meta: { startDate: null, endDate: null },
          },
        })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    await userEvent.click(screen.getByRole('tab', { name: 'Combos' }))

    await waitFor(() => {
      expect(screen.getByText('Frequently Bought Together')).toBeInTheDocument()
    })

    expect(screen.getByText('Flat White + Brownie')).toBeInTheDocument()
    expect(screen.getByText('Long White + Muffin')).toBeInTheDocument()
  })

  it('maps heatmap weekday indexes to the correct rows', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: [{ dayOfWeek: 1, hour: 8, revenue: 100, transactions: 3 }],
          },
        })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({
        data: {
          data: [],
          summary: {
            totalRevenue: 0,
            avgDailyRevenue: 0,
            bestDay: null,
            worstDay: null,
            trend: 0,
          },
        },
      })
    })

    render(<Analytics />)

    await userEvent.click(screen.getByRole('tab', { name: 'Heatmap' }))

    await waitFor(() => {
      expect(screen.getByText('Average Revenue Heatmap')).toBeInTheDocument()
    })

    expect(screen.getByTitle('Mon 08:00 - R100 avg')).toBeInTheDocument()
    expect(screen.getByTitle('Sun 08:00 - R0 avg')).toBeInTheDocument()
  })

  const zeroGrid = () => {
    const heatmap: Array<Record<string, number>> = [] // typed: tsconfig.app.json type-checks test files too (strict)
    for (let day = 0; day <= 6; day++) {
      for (let hour = 6; hour <= 22; hour++)
        heatmap.push({
          dayOfWeek: day,
          hour,
          revenue: 0,
          transactions: 0,
          observedDays: 0,
        })
    }
    return heatmap
  }

  it('says the sales have dates but no times instead of drawing an empty heatmap', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: zeroGrid(),
            meta: {
              timeOfDay: {
                transactionsWithTime: 0,
                transactionsWithoutTime: 120,
              },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))
    expect(await screen.findByText(/dates but no times/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/no trading activity in this window/i)
    ).not.toBeInTheDocument()
  })

  it('notes how many sales the heatmap leaves out for having no time', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: [{ dayOfWeek: 1, hour: 8, revenue: 100, transactions: 3 }],
            meta: {
              timeOfDay: {
                transactionsWithTime: 30,
                transactionsWithoutTime: 12,
              },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))
    expect(
      await screen.findByText(
        /12 sales in this window came from exports with dates but no times/i
      )
    ).toBeInTheDocument()
  })

  it('says "1 sale" when a single sale has no time', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: [{ dayOfWeek: 1, hour: 8, revenue: 100, transactions: 3 }],
            meta: {
              timeOfDay: {
                transactionsWithTime: 30,
                transactionsWithoutTime: 1,
              },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))
    expect(
      await screen.findByText(
        /^1 sale in this window came from an export with dates but no times, so it is not/i
      )
    ).toBeInTheDocument()
  })

  it('shows tipping rate as percentage (no double-multiply)', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/customers')) {
        return Promise.resolve({
          data: {
            insights: {
              avgTransactionValue: 85,
              avgItemsPerTransaction: 2.1,
              cashVsCardRatio: { cash: 30, card: 70 },
              tippingRate: 23.5, // backend already returns percentage form
              avgTip: 4.5,
            },
            meta: { startDate: null, endDate: null },
          },
        })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    await userEvent.click(screen.getByRole('tab', { name: 'Customers' }))

    await waitFor(() => {
      expect(screen.getByText('Tipping rate')).toBeInTheDocument()
    })

    expect(screen.getByText('Items per order')).toBeInTheDocument()
    // Should display "23.5%" not "2350.0%"
    expect(screen.getByText('23.5%')).toBeInTheDocument()
  })

  it('does not invent movers when the backend reports none', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 400,
                totalRevenue: 8000,
                avgPerDay: 10,
                trend: -1.0,
              },
              {
                name: 'Long White',
                totalQty: 380,
                totalRevenue: 7200,
                avgPerDay: 9,
                trend: -2.0,
              },
            ],
            // Backend sign-filters, so an empty array means nothing is rising.
            meta: {
              startDate: null,
              endDate: null,
              risingItems: [],
              decliningItems: [],
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))

    await waitFor(() => expect(screen.getByText('Movers')).toBeInTheDocument())
    expect(screen.getByText(/no rising items/i)).toBeInTheDocument()
    expect(screen.queryByText('+-2.0%')).not.toBeInTheDocument()
    expect(screen.queryByText('+-1.0%')).not.toBeInTheDocument()
  })

  it('says how far short the volume is, not just that it is short', async () => {
    // "Not enough volume to rank movers yet" named the problem without the
    // threshold, so nobody could tell whether they were one busy week away or
    // six months. A small cafe reads this and learns nothing.
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 22,
                totalRevenue: 880,
                avgPerDay: 0.7,
                trend: 4,
              },
              {
                name: 'Croissant',
                totalQty: 9,
                totalRevenue: 270,
                avgPerDay: 0.3,
                trend: -2,
              },
            ],
            meta: {
              startDate: null,
              endDate: null,
              risingItems: [],
              decliningItems: [],
              newItems: [],
              moverFloor: {
                minAvgPerDay: 2,
                windowDays: 7,
                minQty: 14,
                eligibleCount: 0,
                busiestQty: 9,
              },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))

    await waitFor(() => expect(screen.getByText('Movers')).toBeInTheDocument())
    const note = screen.getAllByText(/so ranking movers would be noise/i)[0]
    // The bar, the window it is measured over, and where they actually are.
    expect(note).toHaveTextContent(/14\+ in either of the last two weeks/)
    expect(note).toHaveTextContent(/busiest line sold 9 in a week/)
  })

  it('marks the Movers window as fixed and independent of the range selector', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 400,
                totalRevenue: 8000,
                avgPerDay: 10,
                trend: 5,
              },
            ],
            meta: {
              risingItems: [{ name: 'Flat White', trend: 5 }],
              decliningItems: [],
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))

    await waitFor(() => expect(screen.getByText('Movers')).toBeInTheDocument())
    expect(screen.getByText(/ignores the range above/i)).toBeInTheDocument()
    expect(screen.getByText('Fixed 7-day window')).toBeInTheDocument()
  })

  it('names the window the item Trend column actually measures', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Flat White',
                totalQty: 400,
                totalRevenue: 8000,
                avgPerDay: 10,
                trend: 5,
              },
            ],
            meta: {},
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))

    expect(
      await screen.findByRole('columnheader', { name: /7d vs prior 7d/i })
    ).toBeInTheDocument()
  })

  it('says the heatmap window has no trade rather than drawing an all-zero grid', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        // The backend always emits a full grid, zero-filled.
        const heatmap = []
        for (let day = 0; day <= 6; day++) {
          for (let hour = 6; hour <= 22; hour++) {
            heatmap.push({
              dayOfWeek: day,
              hour,
              revenue: 0,
              transactions: 0,
              observedDays: 0,
            })
          }
        }
        return Promise.resolve({ data: { success: true, heatmap } })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))

    expect(
      await screen.findByText(/no trading activity in this window/i)
    ).toBeInTheDocument()
    expect(screen.queryByTitle(/Mon 08:00/)).not.toBeInTheDocument()
  })

  it('makes heatmap values reachable by keyboard and screen reader', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: [{ dayOfWeek: 1, hour: 8, revenue: 100, transactions: 3 }],
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))

    const cell = await screen.findByRole('button', { name: /monday 08:00/i })
    expect(cell).toHaveAccessibleName(/R100/)
    expect(screen.getByRole('rowheader', { name: 'Mon' })).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: '08:00' })
    ).toBeInTheDocument()
  })

  it('does not report a fabricated payment split when the import has no payment methods', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/customers')) {
        return Promise.resolve({
          data: {
            insights: {
              avgTransactionValue: 85,
              avgItemsPerTransaction: 2.1,
              cashVsCardRatio: null,
              tippingRate: 12,
              avgTip: 4.5,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /customers/i }))

    expect(
      await screen.findByText(/does not include payment methods/i)
    ).toBeInTheDocument()
    expect(screen.queryByText('Card: 0.0%')).not.toBeInTheDocument()
    expect(screen.queryByText('Cash: 0.0%')).not.toBeInTheDocument()
  })

  it('calls an unmeasured customer period empty instead of reporting authoritative zeros', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/customers')) {
        return Promise.resolve({
          data: {
            insights: {
              avgTransactionValue: 0,
              avgItemsPerTransaction: 0,
              cashVsCardRatio: null,
              tippingRate: 0,
              avgTip: 0,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /customers/i }))

    expect(
      await screen.findByText(/no customer data for this period/i)
    ).toBeInTheDocument()
    expect(screen.queryByText('Tipping rate')).not.toBeInTheDocument()
  })

  it('rounds small per-transaction money to cents', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/customers')) {
        return Promise.resolve({
          data: {
            insights: {
              avgTransactionValue: 85.4,
              avgItemsPerTransaction: 2.1,
              cashVsCardRatio: { cash: 30, card: 70 },
              tippingRate: 12,
              avgTip: 4.5,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /customers/i }))

    // en-ZA writes the decimal separator as a comma.
    expect(await screen.findByText('R4,50')).toBeInTheDocument()
  })

  it('keeps the range selector and offers a retry when a tab fails to load', async () => {
    let attempts = 0
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        attempts += 1
        return Promise.reject(new Error('timeout'))
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))

    expect(
      await screen.findByText(/Nothing came back from the server/i)
    ).toBeInTheDocument()
    expect(
      screen.getByRole('group', { name: /date range/i })
    ).toBeInTheDocument()

    const before = attempts
    await userEvent.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => expect(attempts).toBeGreaterThan(before))
  })

  it('exposes tab state through tab semantics rather than colour alone', async () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)

    const revenue = screen.getByRole('tab', { name: 'Revenue' })
    expect(revenue).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Items' })).toHaveAttribute(
      'aria-selected',
      'false'
    )
    expect(screen.getByRole('tablist')).toBeInTheDocument()

    revenue.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Items' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('announces which range is applied', async () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)

    const group = screen.getByRole('group', { name: /date range/i })
    const thirty = within(group).getByRole('button', { name: /last 30 days/i })
    expect(thirty).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(group).getByRole('button', { name: /last 7 days/i })
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('carries one range across tabs instead of silently resetting it', async () => {
    mockGet.mockImplementation(() => Promise.resolve({ data: {} }))
    render(<Analytics />)

    await userEvent.click(
      within(screen.getByRole('group', { name: /date range/i })).getByRole(
        'button',
        { name: /last 7 days/i }
      )
    )
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))
    await userEvent.click(screen.getByRole('tab', { name: /revenue/i }))

    await waitFor(() => {
      expect(
        within(screen.getByRole('group', { name: /date range/i })).getByRole(
          'button',
          { name: /last 7 days/i }
        )
      ).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('asks the server for the last N cafe days instead of computing dates in the browser', async () => {
    mockGet.mockImplementation(() => new Promise(() => {}))
    render(<Analytics />)

    await waitFor(() => expect(mockGet).toHaveBeenCalled())
    const revenueUrl = String(
      mockGet.mock.calls.find((call) =>
        String(call[0]).includes('/analytics/revenue')
      )?.[0]
    )
    expect(revenueUrl).toContain('days=30')
    expect(revenueUrl).not.toMatch(/startDate|endDate/)
  })

  it('gives screen readers the revenue numbers the chart draws', async () => {
    const summary = {
      totalRevenue: 11000,
      avgDailyRevenue: 5500,
      bestDay: { date: '2026-03-02', revenue: 6000 },
      worstDay: { date: '2026-03-01', revenue: 5000 },
      trend: 5.2,
    }
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/revenue')) {
        return Promise.resolve({
          data: {
            data: [
              { date: '2026-03-01', revenue: 5000, transactions: 50 },
              { date: '2026-03-02', revenue: 6000, transactions: 60 },
            ],
            summary,
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    const table = await screen.findByRole('table', { name: /daily revenue/i })
    expect(
      within(table).getByText((text) => text.replace(/\s/g, '') === 'R6000')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /daily revenue/i })
    ).toBeInTheDocument()
  })

  it('renders the revenue chart on first paint without a width(-1) size warning', async () => {
    // jsdom has no layout and no ResizeObserver, so Recharts never measures the
    // wrapper: whatever size the container assumes initially is what renders.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const summary = {
      totalRevenue: 11000,
      avgDailyRevenue: 5500,
      bestDay: { date: '2026-03-02', revenue: 6000 },
      worstDay: { date: '2026-03-01', revenue: 5000 },
      trend: 5.2,
    }
    const revenueData = {
      data: [
        { date: '2026-03-01', revenue: 5000, transactions: 50 },
        { date: '2026-03-02', revenue: 6000, transactions: 60 },
      ],
      summary,
      meta: {
        startDate: '2026-03-01',
        endDate: '2026-03-02',
        period: 'daily',
        summary,
      },
    }
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      return Promise.resolve({ data: revenueData })
    })

    render(<Analytics />)

    expect(await screen.findByTestId('area-chart')).toBeInTheDocument()
    const sizeWarnings = warn.mock.calls.filter((call) =>
      String(call[0]).includes('width(-1)')
    )
    expect(sizeWarnings).toEqual([])
    warn.mockRestore()
  })
  it('shows the trend against the windows the server compared, not the client clock', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/revenue')) {
        return Promise.resolve({
          data: {
            data: [{ date: '2026-08-03', revenue: 5000, transactions: 10 }],
            summary: {
              totalRevenue: 145000,
              avgDailyRevenue: 5000,
              bestDay: { date: '2026-08-03', revenue: 5000 },
              worstDay: { date: '2026-08-03', revenue: 5000 },
              trend: 0,
            },
            meta: {
              effectiveStartDay: '2026-07-06',
              effectiveEndDay: '2026-08-04',
              effectiveDays: 30,
              defaultedStartDate: false,
              effectiveWindow: {
                startDate: '2026-07-06',
                endDate: '2026-08-03',
                days: 29,
                endReason: 'today_incomplete',
              },
              comparisonWindow: {
                startDate: '2026-06-07',
                endDate: '2026-07-05',
                days: 29,
              },
              trendReason: null,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    expect(await screen.findByText('+0.0%')).toBeInTheDocument()
    expect(
      screen.getByLabelText('Revenue comparison')
    ).toHaveTextContent('6 Jul – 3 Aug vs 7 Jun – 5 Jul · today left out')
  })

  it('shows no trend, and says why, when the server cannot compare honestly', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/revenue')) {
        return Promise.resolve({
          data: {
            data: [{ date: '2026-08-03', revenue: 5000, transactions: 10 }],
            summary: {
              totalRevenue: 50000,
              avgDailyRevenue: 5000,
              bestDay: null,
              worstDay: null,
              trend: null,
            },
            meta: {
              trendReason: 'insufficient_history',
              effectiveWindow: null,
              comparisonWindow: null,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    expect(
      await screen.findByText(/not enough history before this range/i)
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Trend unavailable' })).toHaveTextContent('—')
    expect(screen.queryByText('+0.0%')).not.toBeInTheDocument()
  })

  it('states the window the server queried, in cafe-local days, on whichever tab is open', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/revenue')) {
        return Promise.resolve({
          data: {
            data: [],
            summary: {
              totalRevenue: 0,
              avgDailyRevenue: 0,
              bestDay: null,
              worstDay: null,
              trend: null,
            },
            meta: {
              effectiveStartDay: '2026-07-06',
              effectiveEndDay: '2026-08-04',
              effectiveDays: 30,
              trendReason: 'no_data_in_window',
            },
          },
        })
      }
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [],
            meta: {
              effectiveStartDay: '2026-07-29',
              effectiveEndDay: '2026-08-04',
              effectiveDays: 7,
              risingItems: [],
              decliningItems: [],
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    expect(
      await screen.findByText('Showing 6 Jul – 4 Aug · 30 days')
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Revenue' }))
    await userEvent.click(screen.getByRole('button', { name: 'Last 30 days' }))
    expect(
      screen.getByText('Showing 6 Jul – 4 Aug · 30 days')
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    expect(
      await screen.findByText('Showing 29 Jul – 4 Aug · 7 days')
    ).toBeInTheDocument()
  })

  it('keeps a legacy server trend when window metadata is absent', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/revenue')
          ? {
              data: [],
              summary: {
                totalRevenue: 0,
                avgDailyRevenue: 0,
                bestDay: null,
                worstDay: null,
                trend: 5.2,
              },
            }
          : {},
      })
    )
    render(<Analytics />)
    expect(await screen.findByText('+5.2%')).toBeInTheDocument()
    expect(screen.queryByText(/^Showing /)).not.toBeInTheDocument()
    expect(screen.queryByText(/ vs /)).not.toBeInTheDocument()
  })

  it('keeps the refund explanation visible when a range has refunds and no sales', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/customers')
          ? {
              insights: {
                transactions: 0,
                avgTransactionValue: 0,
                avgItemsPerTransaction: 0,
                cashVsCardRatio: null,
                tippingRate: 0,
                avgTip: 0,
                refunds: { count: 1, value: 50 },
              },
            }
          : {},
      })
    )
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Customers' }))
    expect(
      await screen.findByText(/1 refund .*not counted as a sale/)
    ).toBeInTheDocument()
    expect(
      screen.queryByText('No customer data for this period')
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('No sales in this range, so there is nothing to split')
    ).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(4)
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument()
  })

  it('keeps a persistent status container and clears a stale window when the next tab has no metadata', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/revenue')
          ? {
              data: [],
              summary: {
                totalRevenue: 0,
                avgDailyRevenue: 0,
                bestDay: null,
                worstDay: null,
                trend: null,
              },
              meta: {
                effectiveStartDay: '2026-07-06',
                effectiveEndDay: '2026-08-04',
                effectiveDays: 30,
              },
            }
          : { items: [] },
      })
    )
    render(<Analytics />)
    const status = screen.getByRole('status')
    expect(
      await screen.findByText('Showing 6 Jul – 4 Aug · 30 days')
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Trend unavailable')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    await screen.findAllByText('No item data available')
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toBeEmptyDOMElement()
  })

  it('clears the previous window while the next tab request is still pending', async () => {
    let resolveItems!: (value: { data: { items: never[] } }) => void
    const pendingItems = new Promise<{ data: { items: never[] } }>((resolve) => { resolveItems = resolve })
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) return pendingItems
      return Promise.resolve({ data: url.includes('/analytics/revenue')
        ? { data: [], summary: { totalRevenue: 0, avgDailyRevenue: 0, bestDay: null, worstDay: null, trend: null },
            meta: combinedWindow }
        : {} })
    })
    render(<Analytics />)
    await screen.findByText(/Showing 21 Aug – 19 Sep · 30 days/)
    const status = screen.getByRole('status')
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    expect(mockGet).toHaveBeenLastCalledWith(expect.stringContaining('/analytics/items'), expect.anything())
    // No response or period change has cleared this: only selecting the tab can do it.
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toBeEmptyDOMElement()
    resolveItems({ data: { items: [] } })
    await screen.findAllByText('No item data available')
  })

  it('clears the previous window when a new range fetch fails', async () => {
    let calls = 0
    mockGet.mockImplementation((url: string) => {
      if (!url.includes('/analytics/revenue'))
        return Promise.resolve({ data: {} })
      calls += 1
      if (calls > 1) return Promise.reject(new Error('offline'))
      return Promise.resolve({
        data: {
          data: [],
          summary: {
            totalRevenue: 0,
            avgDailyRevenue: 0,
            bestDay: null,
            worstDay: null,
            trend: null,
          },
          meta: {
            effectiveStartDay: '2026-07-06',
            effectiveEndDay: '2026-08-04',
            effectiveDays: 30,
          },
        },
      })
    })
    render(<Analytics />)
    await screen.findByText('Showing 6 Jul – 4 Aug · 30 days')
    await userEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    await screen.findByText('Nothing came back from the server. Check your connection, then try again.')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('splits payments into card, cash and other, and says what was left out', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/customers')) {
        return Promise.resolve({
          data: {
            insights: {
              transactions: 8,
              avgTransactionValue: 62.5,
              avgItemsPerTransaction: 1.4,
              cashVsCardRatio: { cash: 28.6, card: 42.9, other: 28.6 },
              paymentMethodCoverage: { known: 7, unknown: 1 },
              refunds: { count: 1, value: 50 },
              tippingRate: 25,
              avgTip: 15,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /customers/i }))

    expect(await screen.findByText('Other: 28.6%')).toBeInTheDocument()
    expect(screen.getByText('Card: 42.9%')).toBeInTheDocument()
    expect(screen.getByText('Cash: 28.6%')).toBeInTheDocument()
    expect(
      screen.getByText(/1 sale has no payment method/i)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/1 refund \(R50,00\) not counted as a sale/i)
    ).toBeInTheDocument()
  })

  it('says the daily average is per open day', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/revenue')) {
        return Promise.resolve({
          data: {
            data: [{ date: '2026-03-02', revenue: 160, transactions: 2 }],
            summary: {
              totalRevenue: 450,
              avgDailyRevenue: 64.29,
              openDays: 7,
              bestDay: { date: '2026-03-02', revenue: 160 },
              worstDay: { date: '2026-03-04', revenue: 0 },
              trend: null,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)

    expect(await screen.findByText('across 7 open days')).toBeInTheDocument()
  })

  it('does not invent optional analytics facts for an older customer response', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/customers')
          ? {
              insights: {
                avgTransactionValue: 50,
                avgItemsPerTransaction: 1,
                tippingRate: 0,
                avgTip: 0,
                cashVsCardRatio: { card: 75, cash: 25 },
              },
            }
          : {},
      })
    )
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Customers' }))
    expect(await screen.findByText('Card: 75.0%')).toBeInTheDocument()
    expect(screen.queryByText(/^Other:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/open days|refund/i)).not.toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /payment method split/i })
    ).not.toHaveAccessibleName(/other/i)
  })

  it('lists new items as new and shows the movers the server ranked', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/items')) {
        return Promise.resolve({
          data: {
            items: [
              {
                name: 'Latte',
                totalQty: 92,
                totalRevenue: 2760,
                avgPerDay: 6.6,
                trend: 30,
                isNew: false,
              },
              {
                name: 'Iced Matcha',
                totalQty: 20,
                totalRevenue: 900,
                avgPerDay: 1.4,
                trend: null,
                isNew: true,
              },
            ],
            meta: {
              risingItems: [{ name: 'Oat Latte', trend: 45 }],
              decliningItems: [],
              newItems: [{ name: 'Iced Matcha', currentQty: 20 }],
              moverFloor: {
                minAvgPerDay: 2,
                windowDays: 7,
                minQty: 14,
                eligibleCount: 2,
                busiestQty: 52,
              },
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /items/i }))

    // Oat Latte is not among the top items by revenue; the old client filter dropped it.
    expect(await screen.findByText('Oat Latte')).toBeInTheDocument()
    expect(screen.getByText('+45.0%')).toBeInTheDocument()
    expect(screen.getByText('New in the last 7 days')).toBeInTheDocument()
    expect(screen.getByText('20 sold · new')).toBeInTheDocument()
    expect(screen.queryByText('+100.0%')).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('table')).getByText('New')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Avg per open day' })
    ).toBeInTheDocument()
  })

  it('keeps a sixth qualifying new table row labelled New outside the top-five panel', async () => {
    const names = ['A Latte', 'B Latte', 'C Latte', 'D Latte', 'E Latte', 'Sixth Latte']
    mockGet.mockImplementation((url: string) => Promise.resolve({
      data: url.includes('/analytics/items') ? {
        items: [
          ...names.map((name) => ({ name, totalQty: 20, totalRevenue: 800, avgPerDay: 2.9, trend: null, isNew: true })),
          { name: 'Low Volume', totalQty: 2, totalRevenue: 80, avgPerDay: 0.3, trend: null, isNew: false },
        ],
        meta: {
          risingItems: [], decliningItems: [],
          newItems: names.slice(0, 5).map((name) => ({ name, currentQty: 20 })),
          moverFloor: { minQty: 14, windowDays: 7, eligibleCount: 6, belowFloorCount: 1, busiestQty: 20 },
        },
      } : {},
    }))
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    const sixth = await screen.findByRole('row', { name: /Sixth Latte/ })
    expect(within(sixth).getByText('New')).toBeInTheDocument()
    expect(screen.getAllByText('20 sold · new')).toHaveLength(5)
    const low = screen.getByRole('row', { name: /Low Volume/ })
    expect(within(low).queryByText('New')).not.toBeInTheDocument()
    expect(within(low).getByText('No sales in the earlier week')).toBeInTheDocument()
  })

  it('dims hours the cafe is closed and says so', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.resolve({
          data: {
            success: true,
            heatmap: [
              {
                dayOfWeek: 1,
                hour: 8,
                revenue: 100,
                transactions: 3,
                isOpen: true,
              },
              {
                dayOfWeek: 0,
                hour: 8,
                revenue: 0,
                transactions: 0,
                isOpen: false,
              },
              {
                dayOfWeek: 0,
                hour: 10,
                revenue: 40,
                transactions: 1,
                isOpen: false,
              },
            ],
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))

    const closed = await screen.findByRole('button', {
      name: /sunday 08:00, closed/i,
    })
    expect(closed).toHaveAttribute(
      'title',
      'Sun 08:00 - Closed: outside your trading hours'
    )
    expect(closed).toHaveAttribute('data-closed', 'true')
    expect(closed.querySelector('[data-closed-fill]')).not.toBeNull()
    expect(
      screen.getByRole('button', { name: /sunday 10:00, closed/i })
    ).toHaveAttribute(
      'title',
      'Sun 10:00 - Closed: outside your trading hours; sales recorded while closed'
    )
    const open = screen.getByRole('button', { name: /monday 08:00/i })
    expect(open).not.toHaveAttribute('data-closed')
    expect(open.getAttribute('aria-label')).not.toMatch(/closed/i)
  })

  it('says when combos are a sample of the most recent baskets', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/combos')) {
        return Promise.resolve({
          data: {
            success: true,
            data: [{ pair: ['Flat White', 'Muffin'], count: 10 }],
            meta: {
              truncated: true,
              basketsConsidered: 10,
              basketsClipped: 2,
              maxBaskets: 10,
              maxItemsPerBasket: 20,
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Combos' }))

    expect(
      await screen.findByText(
        /based on the most recent 10 baskets with two or more items in this range/i
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText(/2 baskets were cut to 20 items/i)
    ).toBeInTheDocument()
  })

  it("shows the server's reason when Performance is rate limited, and keeps Retry", async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/analytics/heatmap')) {
        return Promise.reject({
          response: {
            status: 429,
            data: {
              success: false,
              code: 'ANALYTICS_RATE_LIMITED',
              message:
                'Too many Performance requests. Wait a minute and try again.',
            },
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))

    expect(
      await screen.findByText(
        'Too many Performance requests. Wait a minute and try again.'
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
  })

  it('explains a codeless IP limit and disables immediate Retry', async () => {
    mockGet.mockImplementation((url: string) =>
      url.includes('/analytics/heatmap')
        ? Promise.reject({
            response: { status: 429, data: 'Too many requests' },
          })
        : Promise.resolve({ data: {} })
    )
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: /heatmap/i }))
    expect(
      await screen.findByText(
        'Wait a moment, then try again.'
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeDisabled()
  })

  it('keeps an older item with no trend readable as an accessible dash', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/analytics/items')
          ? {
              items: [
                {
                  name: 'Legacy Latte',
                  totalQty: 2,
                  totalRevenue: 80,
                  avgPerDay: 1,
                },
              ],
            }
          : {},
      })
    )
    render(<Analytics />)
    await userEvent.click(screen.getByRole('tab', { name: 'Items' }))
    const row = await screen.findByRole('row', { name: /Legacy Latte/ })
    expect(
      within(row).getByText('No sales in the earlier week')
    ).toBeInTheDocument()
    expect(screen.queryByText(/undefined|NaN/)).not.toBeInTheDocument()
  })
})
