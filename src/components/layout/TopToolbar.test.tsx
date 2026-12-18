import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { TopToolbar } from './TopToolbar'
import { AuthContext } from '@/contexts/AuthContext'
import api from '@/lib/api'
import { GUAVA_CREDITS_UPDATED_EVENT } from '@/lib/creditEvents'

vi.mock('@/lib/api', () => ({
  default: { get: vi.fn() },
}))

const apiMock = api as unknown as { get: ReturnType<typeof vi.fn> }

function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <div data-testid="location">{location.pathname}{location.search}</div>
      <button type="button" onClick={() => navigate('/history')}>Probe: go to History</button>
      <button type="button" onClick={() => navigate(-1)}>Probe: browser Back</button>
    </>
  )
}

function renderToolbar({ available = 1234, logout = vi.fn().mockResolvedValue(undefined), organization = { plan: 'starter', billingStatus: 'trialing', billingCycle: 'monthly' } } = {}) {
  apiMock.get.mockResolvedValue({
    data: {
      credits: { included: 500, bonus: 1000, used: 266, available, resetAt: '2026-06-01T00:00:00.000Z' },
      organization,
      plan: { id: 'starter', name: 'Starter', includedGuavaCredits: 500 },
    },
  })

  render(
    <MemoryRouter initialEntries={['/today']}>
      <AuthContext.Provider
        value={{
          user: {
            id: 'u1',
            email: 'shaun@example.com',
            name: 'Shaun Schoeman',
            role: 'owner',
            orgId: 'org1',
            cafeIds: ['cafe1'],
            activeCafeId: 'cafe1',
          },
          isLoading: false,
          isOwner: true,
          login: vi.fn(),
          logout,
          register: vi.fn(),
          switchCafe: vi.fn(),
        }}
      >
        <TopToolbar />
        <LocationProbe />
      </AuthContext.Provider>
    </MemoryRouter>
  )

  return { logout }
}

describe('TopToolbar', () => {
  const GRACE = {
    plan: 'growth',
    billingStatus: 'past_due',
    billingCycle: 'monthly',
    billingAccess: {
      allowed: false,
      status: 'grace',
      readOnly: true,
      reason: 'billing_period_expired',
      periodEnd: '2026-10-01T12:00:00.000Z',
      graceEndsAt: '2026-10-04T12:00:00.000Z',
    },
  }

  it('shows the read-only grace state and links it to billing', async () => {
    renderToolbar({ available: 0, organization: GRACE })

    const control = await screen.findByRole('button', { name: /read-only until 0?4 October 2026/i })
    fireEvent.click(control)

    expect(screen.getByTestId('location')).toHaveTextContent('/settings?section=billing')
  })

  it('shows read-only mode as soon as a request is refused during grace', async () => {
    renderToolbar()
    await waitFor(() => expect(apiMock.get).toHaveBeenCalledWith('/account/credits'))

    act(() => {
      window.dispatchEvent(new CustomEvent('guava:billing-read-only', {
        detail: { periodEnd: '2026-10-01T12:00:00.000Z', graceEndsAt: '2026-10-04T12:00:00.000Z' },
      }))
    })

    expect(await screen.findByRole('button', { name: /read-only until 0?4 October 2026/i })).toBeInTheDocument()
  })

  it('removes the grace control when a confirmed account response restores access', async () => {
    renderToolbar({ available: 0, organization: GRACE })
    await screen.findByRole('button', { name: /read-only until/i })
    act(() => window.dispatchEvent(new CustomEvent('guava:billing-read-only', {
      detail: { periodEnd: '2026-11-01T12:00:00.000Z', graceEndsAt: null },
    })))
    expect(screen.queryByRole('button', { name: /read-only until/i })).not.toBeInTheDocument()
  })

  beforeEach(() => {
    apiMock.get.mockReset()
  })

  it('shows the Guava Credits balance and links it to billing settings', async () => {
    renderToolbar()

    await waitFor(() => expect(apiMock.get).toHaveBeenCalledWith('/account/credits'))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /guava credits balance/i })).toHaveTextContent(/1\s?234/)
    })

    fireEvent.click(screen.getByRole('button', { name: /guava credits balance/i }))

    expect(screen.getByTestId('location')).toHaveTextContent('/settings?section=billing')
  })

  it('surfaces low-credit notifications', async () => {
    renderToolbar({ available: 42 })

    await screen.findByText('42')
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }))

    expect(screen.getByText(/credits running low/i)).toBeInTheDocument()
    expect(screen.getByText(/42 Guava Credits available/i)).toBeInTheDocument()
  })

  it('keeps a post-spend credit event newer than an in-flight balance read', async () => {
    renderToolbar({ available: 1234 })

    act(() => {
      window.dispatchEvent(new CustomEvent(GUAVA_CREDITS_UPDATED_EVENT, {
        detail: { available: 1200, used: 300 },
      }))
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /guava credits balance/i }))
        .toHaveTextContent(/1\s?200/)
    })
  })

  it('offers an optional tour and opens the selected report without taking a paid action', async () => {
    const proto = HTMLDialogElement.prototype
    const saved = ['showModal', 'close'].map(key => [key, Object.getOwnPropertyDescriptor(proto, key)] as const)
    const close = vi.fn(function (this: HTMLDialogElement) { this.open = false })
    Object.defineProperties(proto, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
      close: { configurable: true, value: close },
    })
    try {
      renderToolbar()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Open user menu' }))
      fireEvent.click(screen.getByRole('button', { name: 'Take a quick tour' }))
      expect(await screen.findByText('Bring in your sales')).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
      fireEvent.click(screen.getByRole('button', { name: 'Back' }))
      expect(screen.getByText('1 of 4')).toBeVisible()
      for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }))
      fireEvent.click(screen.getByRole('button', { name: /Open Combos/ }))
      expect(screen.getByTestId('location')).toHaveTextContent('/performance?view=combos')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(close).toHaveBeenCalled()
    } finally {
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(proto, key, descriptor)
        else Reflect.deleteProperty(proto, key)
      }
    }
  })

  it('closes the tour for good when the page changes under it, so coming back does not reopen it', async () => {
    const proto = HTMLDialogElement.prototype
    const saved = ['showModal', 'close'].map(key => [key, Object.getOwnPropertyDescriptor(proto, key)] as const)
    Object.defineProperties(proto, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
    })
    try {
      renderToolbar()
      fireEvent.click(screen.getByRole('button', { name: 'Open user menu' }))
      fireEvent.click(screen.getByRole('button', { name: 'Take a quick tour' }))
      expect(await screen.findByText('Bring in your sales')).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: 'Probe: go to History', hidden: true }))
      expect(screen.getByTestId('location')).toHaveTextContent('/history')
      expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Probe: browser Back', hidden: true }))
      expect(screen.getByTestId('location')).toHaveTextContent('/today')
      expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument()
      expect(screen.queryByText('Bring in your sales')).not.toBeInTheDocument()
    } finally {
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(proto, key, descriptor)
        else Reflect.deleteProperty(proto, key)
      }
    }
  })

  it('opens the user menu and signs out', async () => {
    const logout = vi.fn().mockResolvedValue(undefined)
    renderToolbar({ logout })

    expect(screen.queryByRole('button', { name: /open settings/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /open user menu/i }))
    expect(screen.getByText('shaun@example.com')).toBeInTheDocument()
    expect(screen.queryByText('Account')).not.toBeInTheDocument()
    expect(screen.queryByText('Billing and usage')).not.toBeInTheDocument()
    expect(screen.queryByText('Settings')).not.toBeInTheDocument()
    expect(screen.queryByText('Guava Credits')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))

    await waitFor(() => expect(logout).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/login'))
  })
})
