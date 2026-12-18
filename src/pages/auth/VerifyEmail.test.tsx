import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router'
import { StrictMode } from 'react'
import VerifyEmail from './VerifyEmail'

vi.mock('@/assets/logo.png', () => ({ default: 'logo.png' }))
const auth = { user: null as null | object, login: vi.fn(), isLoading: false, bootstrapError: false }
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }))
const verified = { status: 201, data: { success: true, email: 'new@example.test' } }
const mockPost = vi.fn()
vi.mock('@/lib/api', () => ({
  default: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}))

const token = 'b'.repeat(43)

// StrictMode double-invokes effects; the token is one-shot, so this is where the page used to break.
function renderPage() {
  return render(
    <StrictMode>
      <BrowserRouter>
        <VerifyEmail />
      </BrowserRouter>
    </StrictMode>
  )
}

async function submitPassword(value = 'victim-password-1') {
  await userEvent.type(await screen.findByLabelText(/^password$/i), value)
  await userEvent.click(screen.getByRole('button', { name: /verify and finish/i }))
}

describe('VerifyEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    auth.isLoading = false
    auth.bootstrapError = false
    auth.user = null
    auth.login.mockReset()
    window.history.replaceState(null, '', `/verify-email#token=${token}`)
    mockPost.mockResolvedValue({ status: 201, data: { success: true, message: 'Email verified. You can now sign in.' } })
  })

  it('signs in only after proof and replaces the route with Today', async () => {
    mockPost.mockResolvedValueOnce(verified)
    renderPage()
    expect(auth.login).not.toHaveBeenCalled()
    await submitPassword()
    await waitFor(() => expect(window.location.pathname).toBe('/today'))
    expect(auth.login).toHaveBeenCalledWith(verified.data.email, 'victim-password-1', expect.any(AbortSignal))
  })

  it.each([[200, true], [201, false]])('requires a valid status and success flag (%i, %s)', async (status, success) => {
    mockPost.mockResolvedValueOnce({ status, data: { success, email: verified.data.email } })
    renderPage()
    await submitPassword()
    expect(auth.login).not.toHaveBeenCalled()
    expect(await screen.findByText('Verification failed')).toBeInTheDocument()
  })

  it.each(['isLoading', 'bootstrapError', 'missingEmail'])('avoids auto-login on %s', async condition => {
    auth.isLoading = condition === 'isLoading'
    auth.bootstrapError = condition === 'bootstrapError'
    mockPost.mockResolvedValueOnce(condition === 'missingEmail'
      ? { status: 201, data: { success: true, email: ' ' } }
      : verified)
    renderPage()
    await submitPassword()
    expect(auth.login).not.toHaveBeenCalled()
  })

  it.each([true, false])('ignores stale sign-in completion (success %s)', async success => {
    let finish!: () => void
    auth.login.mockReturnValueOnce(new Promise<void>((resolve, reject) => {
      finish = () => success ? resolve() : reject(new Error('late'))
    }))
    mockPost.mockResolvedValueOnce(verified)
    renderPage()
    await submitPassword()
    expect(auth.login).toHaveBeenCalledTimes(1)
    act(() => {
      window.history.replaceState(null, '', '/verify-email#token=replacement')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await act(async () => finish())
    expect(window.location.pathname).toBe('/verify-email')
    expect(screen.getByLabelText(/^password$/i)).toHaveValue('')
  })

  it('leaves a signed-in owner alone', async () => {
    auth.user = { id: 'existing' }
    mockPost.mockResolvedValueOnce(verified)
    renderPage()
    await submitPassword()
    expect(await screen.findByText('Email verified')).toBeInTheDocument()
    expect(auth.login).not.toHaveBeenCalled()
  })

  it.each([429, 503])('falls back to a prefilled sign-in on %i without a password in history', async status => {
    auth.login.mockRejectedValueOnce({ response: { status } })
    mockPost.mockResolvedValueOnce(verified)
    renderPage()
    await submitPassword()
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(window.history.state.usr).toEqual({ verifiedEmail: verified.data.email })
  })

  it('cancels an unfinished sign-in if the page is left', async () => {
    auth.login.mockImplementationOnce(() => new Promise(() => {}))
    mockPost.mockResolvedValueOnce(verified)
    const view = renderPage()
    await submitPassword()
    expect(auth.login).toHaveBeenCalledTimes(1)
    view.unmount()
    expect(auth.login.mock.calls[0][2].aborted).toBe(true)
  })

  it('accepts a replacement link in the same tab and ignores the previous response', async () => {
    let finish!: () => void
    mockPost.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve(verified) }))
    renderPage()
    await submitPassword('old-password')
    const fresh = 'c'.repeat(43)
    act(() => {
      window.history.replaceState(null, '', `/verify-email#token=${fresh}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(window.location.hash).toBe('')
    expect(screen.getByLabelText(/^password$/i)).toHaveValue('')
    await act(async () => finish())
    expect(auth.login).not.toHaveBeenCalled()
    expect(screen.queryByText('Email verified')).not.toBeInTheDocument()
    await submitPassword('new-password')
    expect(mockPost).toHaveBeenLastCalledWith('/auth/verify-email', { token: fresh, password: 'new-password' })
  })

  it('asks for the sign-up password before spending the link', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { name: /finish creating your account/i })).toBeInTheDocument()
    expect(mockPost).not.toHaveBeenCalled()

    await submitPassword()

    await waitFor(() => expect(screen.getByText('Email verified')).toBeInTheDocument())
    expect(auth.login).not.toHaveBeenCalled()
    expect(mockPost).toHaveBeenCalledTimes(1)
    expect(mockPost).toHaveBeenCalledWith('/auth/verify-email', { token, password: 'victim-password-1' })
  })

  it('strips the token from the address bar before anything is submitted', async () => {
    renderPage()
    await screen.findByLabelText(/^password$/i)
    expect(window.location.hash).toBe('')
  })

  it('keeps the form and says why when the password does not match this sign-up', async () => {
    mockPost.mockRejectedValueOnce({
      response: {
        status: 401,
        data: {
          code: 'VERIFICATION_PASSWORD_MISMATCH',
          message: 'That is not the password used for this sign-up. If you did not sign up, you can ignore the email.',
        },
      },
    })
    renderPage()
    await submitPassword('wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent(/not the password used for this sign-up/i)
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument()
    expect(screen.queryByText('Verification failed')).not.toBeInTheDocument()
  })

  it('reports a link with no token as incomplete without asking for a password', async () => {
    window.history.replaceState(null, '', '/verify-email')
    renderPage()
    await waitFor(() => expect(screen.getByText('Verification failed')).toBeInTheDocument())
    expect(screen.getByText('This verification link is invalid or incomplete.')).toBeInTheDocument()
    expect(screen.queryByLabelText(/^password$/i)).not.toBeInTheDocument()
  })

  it('surfaces the server message when the link is expired or replaced', async () => {
    mockPost.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'This verification link is invalid or has expired' } },
    })
    renderPage()
    await submitPassword()
    await waitFor(() => expect(screen.getByText('Verification failed')).toBeInTheDocument())
    expect(screen.getByText('This verification link is invalid or has expired')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /resend verification email/i })).toHaveAttribute('href', '/login?resend=1')
  })
})
