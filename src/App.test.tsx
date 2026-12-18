import { useContext } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Navigate, useLocation, useNavigate } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AppLayout, RouteFocusContext } from '@/components/layout/AppLayout'
import App, { RouteFocusProvider } from './App'

const { session, get } = vi.hoisted(() => ({
  session: { user: { id: 'owner', orgId: 'one', activeCafeId: 'first', role: 'owner' }, isLoading: false },
  get: vi.fn((_url: string) => new Promise(() => {})),
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => session }))
vi.mock('@/lib/api', () => ({ default: { get } }))
vi.mock('@/pages/Dashboard', () => ({ default: () => <AppLayout title="Today">Today page</AppLayout> }))
vi.mock('@/pages/Forecasts', () => ({ default: () => <AppLayout title="Planning">Plan a day</AppLayout> }))

it('keeps the signed-in frame through page changes and resets it on a cafe switch', async () => {
  const user = userEvent.setup()
  get.mockClear()
  const portal = () => <MemoryRouter initialEntries={['/today']}><App /></MemoryRouter>
  const { rerender } = render(portal())
  const main = await screen.findByRole('main', { name: 'Today' })
  const header = screen.getByRole('banner')
  const nav = screen.getByRole('navigation', { name: 'Main' })
  await user.click(screen.getByRole('link', { name: 'Planning' }))
  expect(await screen.findByRole('main', { name: 'Planning' })).toBe(main)
  expect(main).toHaveFocus()
  expect(screen.getByRole('banner')).toBe(header)
  expect(screen.getByRole('navigation', { name: 'Main' })).toBe(nav)
  expect(get.mock.calls.filter(([url]) => url === '/cafe/me')).toHaveLength(1)

  try {
    session.user.activeCafeId = 'second'
    rerender(portal())
    expect(await screen.findByRole('main', { name: 'Planning' })).not.toBe(main)
    expect(screen.getByRole('banner')).not.toBe(header)
    expect(get.mock.calls.filter(([url]) => url === '/cafe/me')).toHaveLength(2)
  } finally {
    session.user.activeCafeId = 'first'
  }
})

it('explains an unknown address and offers a way to Today instead of silently redirecting', async () => {
  render(<MemoryRouter initialEntries={['/this-page-does-not-exist']}><App /></MemoryRouter>)
  expect(await screen.findByRole('heading', { name: 'Page not found', level: 1 })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to Today' })).toHaveAttribute('href', '/today')
  expect(screen.queryByText('Today page')).not.toBeInTheDocument()
})

function Probe() {
  const { shouldFocusMain, announcePage } = useContext(RouteFocusContext)
  const navigate = useNavigate()

  return (
    <>
      <span data-testid="should-focus">{String(shouldFocusMain)}</span>
      <button type="button" onClick={() => navigate('/planning')}>
        Go to planning
      </button>
      <button type="button" onClick={() => announcePage('Planning')}>
        Announce
      </button>
    </>
  )
}

function RedirectingEntry() {
  const { pathname } = useLocation()
  if (pathname === '/') return <Navigate to="/today" replace />
  return <Probe />
}

function renderProvider(initialEntry: string, children = <Probe />) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <RouteFocusProvider>{children}</RouteFocusProvider>
    </MemoryRouter>
  )
}

describe('RouteFocusProvider', () => {
  it('does not ask the shell to take focus on the first paint', () => {
    renderProvider('/today')

    expect(screen.getByTestId('should-focus')).toHaveTextContent('false')
  })

  it('asks the shell to take focus once the route changes', async () => {
    const user = userEvent.setup()
    renderProvider('/today')

    await user.click(screen.getByRole('button', { name: 'Go to planning' }))

    expect(screen.getByTestId('should-focus')).toHaveTextContent('true')
  })

  it('treats an entry-URL redirect as part of the first paint', () => {
    renderProvider('/', <RedirectingEntry />)

    expect(screen.getByTestId('should-focus')).toHaveTextContent('false')
  })

  it('announces the page politely without disturbing the visible layout', async () => {
    const user = userEvent.setup()
    renderProvider('/today')

    const announcer = screen.getByRole('status')
    expect(announcer).toHaveAttribute('aria-live', 'polite')
    expect(announcer.className).toContain('sr-only')
    expect(announcer).toBeEmptyDOMElement()

    await user.click(screen.getByRole('button', { name: 'Announce' }))

    expect(screen.getByRole('status')).toHaveTextContent('Planning')
  })
})
