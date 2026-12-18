import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@/test/test-utils'
import Connect from './Connect'

// Mock assets
vi.mock('@/assets/logo.png', () => ({ default: 'logo.png' }))
vi.mock('@/assets/guava-icon.png', () => ({ default: 'icon.png' }))

// Mock ColumnMappingWizard for wizard-appearance tests
vi.mock('@/components/upload/ColumnMappingWizard', () => ({
  ColumnMappingWizard: ({ open, onCancel, assistiveNotice, errorMessage }: { open: boolean; onCancel: () => void; assistiveNotice?: string | null; errorMessage?: string | null }) =>
    open ? (
      <div data-testid="column-mapping-wizard">
        Match your sales columns
        <p>{assistiveNotice}</p>
        <p>{errorMessage}</p>
        <button onClick={onCancel}>Cancel mapping</button>
      </div>
    ) : null,
}))

// Mock UploadHistoryCard to avoid API calls in tests. `isDuplicateUploadMessage`
// is the shared duplicate-detection helper Connect imports from the same module,
// so it has to keep its real behaviour here.
vi.mock('@/components/upload/UploadHistoryCard', () => ({
  UploadHistoryCard: () => <div data-testid="upload-history-card" />,
  isDuplicateUploadMessage: (message?: string | null) => /already exist/i.test(message || ''),
}))

// Mock the api module. Partial: AuthProvider reads API_CONFIG_ERROR and
// isSessionRejection from it while rendering, and a factory that omits them
// makes vitest throw the moment one is touched.
const mockGet = vi.fn()
const mockPost = vi.fn()
const mockDelete = vi.fn()
vi.mock('@/components/upload/SavedMappingCard', () => ({ SavedMappingCard: () => <div data-testid="saved-mapping-card" /> }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    refreshAccessToken: () => Promise.resolve('test-access-token'),
    default: {
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
      put: vi.fn(),
      delete: (...args: unknown[]) => mockDelete(...args),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
      defaults: { baseURL: 'http://localhost:5000/api' },
    },
  }
})

describe('Connect', () => {
  it.each([0, 1])('excludes saved closed Sundays but keeps %i genuine open-day gaps', async (gaps) => {
    const base = mockGet.getMockImplementation()!
    const days = Array.from({ length: 30 }, (_, index) => {
      const date = new Date()
      date.setHours(12, 0, 0, 0)
      date.setDate(date.getDate() - (30 - index))
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      return { date: key, weekday: date.getDay(), count: 1 }
    }).filter((day) => day.weekday !== 0).slice(gaps)
    mockGet.mockImplementation((url: string) => {
      if (url === '/cafe/me') return Promise.resolve({ data: { cafe: { name: 'Weekday Cafe', tradingHoursSaved: true,
        tradingHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isOpen: dayOfWeek !== 0, openTime: '08:00', closeTime: '17:00' })),
      } } })
      if (url === '/transactions/status') return Promise.resolve({ data: { data: {
        latestDataDate: days[days.length - 1]?.date, earliestDataDate: days[0]?.date, daysSinceLatest: 1,
        totalTransactions: days.length, coverage30d: days,
      } } })
      return base(url)
    })
    render(<Connect />)
    expect(await screen.findByText(gaps === 0
      ? /No missing scheduled trading days in the last 30 completed days/
      : /1 scheduled trading days in the last 30 completed days have no data/)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').some((item) => /closed in saved trading hours/.test(item.getAttribute('aria-label') || ''))).toBe(true)
    const chart = screen.getByRole('slider', { name: 'Inspect daily transactions' })
    expect(chart).toHaveValue('29')
    fireEvent.change(chart, { target: { value: '30' } })
    expect(chart).toHaveAttribute('aria-valuetext', 'Today: 0 transactions so far')
    fireEvent.change(chart, { target: { value: '0' } })
    expect(chart.getAttribute('aria-valuetext')).toBe(screen.getAllByRole('listitem')[0].getAttribute('aria-label'))
  })

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    // Default mocks
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) {
        return Promise.resolve({ data: { id: 'u1', role: 'owner', name: 'Test', email: 't@x.za' } })
      }
      if (url.includes('/cafe/me')) {
        return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      }
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })
  })

  it('starts with the file instead of an empty coverage chart', async () => {
    render(<Connect />)
    expect(await screen.findByText('Import your first sales')).toBeVisible()
    expect(screen.getByText(/Yoco/i)).toBeVisible()
    expect(screen.getByText(/Sales → Sales history/)).toBeVisible()
    expect(screen.queryByText('Last 30 days')).not.toBeInTheDocument()
  })

  it('renders upload dropzone', async () => {
    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })
    expect(screen.getByTestId('saved-mapping-card')).toBeInTheDocument()
  })

  it.each([1, 2])('uses the right matching verb for %i waiting menu items', async (count) => {
    const defaultGet = mockGet.getMockImplementation()!
    mockGet.mockImplementation((url: string) => url === '/items'
      ? Promise.resolve({ data: { meta: { needsReview: count } } }) : defaultGet(url))
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') return Promise.resolve({ data: {
        uploadId: 'grammar', posType: 'yoco', columnMapping: { date: 'Date', items: 'Items', total: 'Total' },
        itemsMode: 'packed', headers: ['Date', 'Items', 'Total'], preview: [], needsConfirmation: false,
      } })
      if (url === '/uploads/grammar/confirm') return Promise.resolve({ data: { stats: { imported: 1, skipped: 0, errors: 0, totalRows: 1 } } })
      return Promise.reject(new Error('Unknown URL'))
    })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File(['Date,Items,Total'], 'sales.csv', { type: 'text/csv' })] } })
    const expected = count === 1 ? /1 menu item still needs matching to your/ : /2 menu items still need matching to your/
    expect(await screen.findByText(expected)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'review them' })).toHaveAttribute('href', '/data-health/menu-items')
  })

  it('shows file type validation error for invalid file', async () => {
    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    // Create an invalid file and use fireEvent for the hidden input
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    // Use fireEvent.change instead of userEvent.upload for hidden inputs
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText(/invalid file type/i)).toBeInTheDocument()
    })
  })

  it('tells a .xls owner to save as CSV UTF-8, not .xlsx', async () => {
    render(<Connect />)
    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const file = new File(['ÐÏà'], 'Melkies Sale DEC 25.xls', { type: 'application/vnd.ms-excel' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText(/CSV UTF-8/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/\.xlsx, then upload/i)).toBeNull()
  })

  it('accepts uppercase CSV and XLSX extensions', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url.includes('/transactions/upload')) {
        return Promise.resolve({
          data: {
            uploadId: 'mock-id',
            posType: 'wizard',
            columnMapping: { date: 'Date', items: 'Items', total: 'Total' },
            itemsMode: 'packed',
            headers: ['Date', 'Items', 'Total'],
            preview: [],
            needsConfirmation: false,
          },
        })
      }
      if (url.includes('/uploads/mock-id/confirm')) {
        return Promise.resolve({
          data: { stats: { imported: 1, skipped: 0, errors: 0, totalRows: 1 } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const file = new File(['col1,col2\n1,2'], 'SALES.XLSX', { type: '' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/transactions/upload',
        expect.any(FormData),
        expect.any(Object)
      )
    })
  })

  it('shows size validation error for files over 10 MB', async () => {
    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [oversized] } })

    await waitFor(() => {
      expect(screen.getByText(/too large/i)).toBeInTheDocument()
    })
    expect(mockPost).not.toHaveBeenCalled()
  })

  it('shows upload progress during upload', async () => {
    mockPost.mockImplementation(() => new Promise(() => {})) // Hang to stay in uploading state

    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const file = new File(['col1,col2\n1,2'], 'data.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getAllByText(/uploading/i).length).toBeGreaterThan(0)
    })
  })

  it('shows success state with import count after upload', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url.includes('/transactions/upload')) {
        return Promise.resolve({
          data: {
            uploadId: 'mock-id',
            posType: 'wizard',
            columnMapping: { date: 'Date', total: 'Total' },
            itemsMode: 'packed',
            headers: ['Date', 'Total'],
            preview: [],
            needsConfirmation: false,
          },
        })
      }
      if (url.includes('/uploads/mock-id/confirm')) {
        return Promise.resolve({
          data: { stats: { imported: 500, skipped: 10, errors: 0, totalRows: 510 } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const file = new File(['col1,col2\n1,2'], 'data.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText('Import successful')).toBeInTheDocument()
    })

    expect(screen.getByText('500')).toBeInTheDocument()
    expect(screen.getByText('10')).toBeInTheDocument()
    expect(screen.getByText('510')).toBeInTheDocument()
  })

  it('says how many sales were already imported and from which file', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url.includes('/transactions/upload')) {
        return Promise.resolve({
          data: {
            uploadId: 'mock-id',
            posType: 'wizard',
            columnMapping: { date: 'Date', total: 'Total' },
            itemsMode: 'packed',
            headers: ['Date', 'Total'],
            preview: [],
            needsConfirmation: false,
          },
        })
      }
      if (url.includes('/uploads/mock-id/confirm')) {
        return Promise.resolve({
          data: {
            stats: { imported: 14, skipped: 15, errors: 0, totalRows: 29 },
            overlap: { rows: 15, uploads: [{ uploadId: 'a1', fileName: 'receiptless-a.csv', rows: 15 }] },
          },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)
    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })
    const file = new File(['col1,col2\n1,2'], 'receiptless-b.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText('Import successful')).toBeInTheDocument()
    })
    expect(screen.getByText(/15 sales were already in Your Guava from receiptless-a\.csv/i)).toBeInTheDocument()
  })

  it('opens the mapping wizard when needsConfirmation is true', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') {
        return Promise.resolve({
          data: {
            uploadId: 'u1',
            posType: 'wizard',
            columnMapping: { date: 'When' },
            itemsMode: 'packed',
            headers: ['When', 'Items', 'Total'],
            preview: [],
              needsConfirmation: true,
              mappingAiUnavailableReason: 'rate_limited',
          },
        })
      }
      return Promise.resolve({ data: {} })
    })

    render(<Connect />)

    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })

    const file = new File(['When,Items,Total\n2026-01-01,Coffee,50'], 'data.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByTestId('column-mapping-wizard')).toBeInTheDocument()
    })

    expect(screen.getByText('Match your sales columns')).toBeInTheDocument()
    expect(screen.getByText(/AI column matching is paused for up to a minute/i)).toBeInTheDocument()
  })

  it('recovers a completed import after the confirmation response is lost', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') {
        return Promise.resolve({
          data: {
            uploadId: 'mock-id',
            posType: 'yoco',
            columnMapping: { date: 'Date', items: 'Items', total: 'Total' },
            itemsMode: 'packed',
            headers: ['Date', 'Items', 'Total'],
            preview: [],
            needsConfirmation: false,
          },
        })
      }
      if (url === '/uploads/mock-id/confirm') return Promise.reject(new Error('timeout'))
      return Promise.reject(new Error('Unknown URL'))
    })
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) {
        return Promise.resolve({ data: { id: 'u1', role: 'owner', name: 'Test', email: 't@x.za' } })
      }
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
        })
      }
      if (url === '/uploads/mock-id') {
        return Promise.resolve({
          data: {
            upload: {
              _id: 'mock-id',
              status: 'completed',
              stats: { imported: 12, skipped: 0, errors: 1, totalRows: 13 },
              dateRange: {},
              rowErrors: [{ rowNumber: 4, reason: 'Invalid total' }],
              maintenance: { status: 'queued' },
            },
          },
        })
      }
      if (url.includes('/cafe/me')) return Promise.resolve({ data: { cafe: { name: 'Test' } } })
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, {
      target: { files: [new File(['Date,Items,Total'], 'data.csv', { type: 'text/csv' })] },
    })

    expect(await screen.findByText(/recovered from server status/i)).toBeInTheDocument()
    expect(screen.getByText(/Your forecast will update automatically/i)).toBeVisible()
    expect(screen.getByText(/1 row was not imported/i)).toBeInTheDocument()
    expect(screen.getByText(/Row 4: Invalid total/i)).toBeInTheDocument()
  })
  it('shows the server reference when an upload fails on the server', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') {
        return Promise.reject({
          response: {
            status: 500,
            data: {
              success: false,
              message: 'We could not save this file on our server, so nothing was imported. Please try again in a few minutes.',
              requestId: '3f2c1a9e-5b7d-4c1e-9a0b-1234567890ab',
            },
          },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)
    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })
    const file = new File(['Receipt,Date\n1,2026/06/01'], 'data.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText(/could not save this file on our server/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Reference: 3f2c1a9e-5b7d-4c1e-9a0b-1234567890ab/)).toBeInTheDocument()
  })

  it('does not add a reference to a refusal the owner can fix', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') {
        return Promise.reject({
          response: { status: 400, data: { success: false, message: 'Only CSV and XLSX files are allowed', requestId: 'req-400' } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)
    await waitFor(() => {
      expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
    })
    const file = new File(['a,b\n1,2'], 'data.csv', { type: 'text/csv' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText(/Only CSV and XLSX files are allowed/)).toBeInTheDocument()
    })
    expect(screen.queryByText(/Reference:/)).toBeNull()
  })

})

const stageOnly = (needsConfirmation: boolean) => (url: string) => {
  if (url === '/transactions/upload') {
    return Promise.resolve({
      data: {
        uploadId: 'u1',
        posType: 'wizard',
        columnMapping: { date: 'When', items: 'Items', total: 'Total' },
        itemsMode: 'packed',
        headers: ['When', 'Items', 'Total'],
        preview: [],
        needsConfirmation,
      },
    })
  }
  return Promise.resolve({ data: {} })
}

function dropFiles(files: File[]) {
  const zone = screen.getByRole('button', { name: /choose a sales csv or xlsx file/i })
  fireEvent.drop(zone, { dataTransfer: { files } })
}

function pickFile(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [file] } })
}

describe('Connect first-run guidance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })
  })

  it('states the size limit, row cap and required columns before a file is chosen', async () => {
    render(<Connect />)

    await screen.findByText(/drop your sales csv/i)
    expect(screen.getByText(/up to 10 MB/i)).toBeInTheDocument()
    expect(screen.getByText(/up to 10\s?000 rows/i)).toBeInTheDocument()
    expect(screen.getByText(/needs a date column/i)).toBeInTheDocument()
  })

  it('tells an owner what to do about an oversized export', async () => {
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)

    pickFile(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'year.xlsx', { type: '' }))

    expect(await screen.findByText(/split the file by month/i)).toBeInTheDocument()
  })

  it('tells an owner how to convert a legacy .xls export', async () => {
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)

    pickFile(new File(['x'], 'sales.xls', { type: 'application/vnd.ms-excel' }))

    expect(await screen.findByText(/Save As/i)).toBeInTheDocument()
  })

  it('gives row-based recovery without promising that six-month exports fit the row cap', async () => {
    mockPost.mockRejectedValue({ response: { status: 400, data: { message: 'File exceeds the 10000 row limit' } } })

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'year.csv', { type: 'text/csv' }))

    const instruction = await screen.findByText(/shorter date ranges/i)
    expect(instruction).not.toHaveTextContent(/six months/i)
    expect(instruction).toHaveTextContent('10000 row limit')
    expect(instruction).toHaveTextContent(/each file.*row limit/i)
  })

  it('shows the server sentence when the parser queue is busy', async () => {
    const message = 'Too many uploads are being parsed. Try again shortly.'
    mockPost.mockRejectedValue({ response: { status: 503, data: { code: 'UPLOAD_PARSE_BUSY', message } } })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['Receipt,Total\nA,38\n'], 'sales.csv', { type: 'text/csv' }))
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  // BE-13-T02: failures told apart by code, not by status or wording.
  it('names the size limit when a file is too large', async () => {
    mockPost.mockRejectedValueOnce({ response: { status: 413, data: { success: false, code: 'UPLOAD_TOO_LARGE', message: 'This file is larger than the 10 MB upload limit. Export a shorter date range and upload each part.' } } })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'big.csv', { type: 'text/csv' }))
    expect(await screen.findByText(/larger than the 10 MB upload limit/i)).toBeInTheDocument()
  })

  it('tells the owner how long to wait when uploads are rate limited', async () => {
    mockPost.mockRejectedValueOnce({
      response: { status: 429, data: { success: false, code: 'UPLOAD_RATE_LIMITED', message: 'That is a lot of files at once. Wait a minute, then continue importing.' }, headers: { 'retry-after': '37' } },
    })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    expect(await screen.findByText(/try again in 37 seconds/i)).toBeInTheDocument()
  })

  it('treats UPLOAD_NO_NEW_ROWS as a re-upload whatever its wording', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') return stageOnly(false)(url)
      if (url === '/uploads/u1/confirm') {
        return Promise.reject({ response: { status: 409, data: { success: false, code: 'UPLOAD_NO_NEW_ROWS', message: 'Nothing new: every row in this file is on record.' } } })
      }
      return Promise.resolve({ data: {} })
    })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    expect(await screen.findByText(/already up to date/i)).toBeInTheDocument()
  })

  it('says which dropped file it took and what to do with the rest', async () => {
    mockPost.mockImplementation(() => new Promise(() => {}))

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)

    dropFiles([
      new File(['a'], 'june.csv', { type: 'text/csv' }),
      new File(['b'], 'july.csv', { type: 'text/csv' }),
      new File(['c'], 'august.csv', { type: 'text/csv' }),
    ])

    expect(await screen.findByText(/Only june\.csv is being imported/i)).toBeInTheDocument()
    expect(screen.getByText(/drop the other 2 files/i)).toBeInTheDocument()
  })

  // Q-15: the second test café said "Data is up to date" with sales on only 2 of the last 30 days.
  it('shows how recent the latest sale is and how many days hold sales as two separate facts', async () => {
    const key = (daysAgo: number) => {
      const d = new Date()
      d.setHours(12, 0, 0, 0)
      d.setDate(d.getDate() - daysAgo)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
      if (url.includes('/transactions/status')) {
        return Promise.resolve({ data: { data: {
          latestDataDate: key(1), earliestDataDate: key(2), daysSinceLatest: 1, totalTransactions: 40,
          coverage30d: [{ date: key(2), count: 20 }, { date: key(1), count: 20 }],
        } } })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)

    expect(await screen.findByText(/^Latest sales \d{1,2} \w{3}/)).toBeInTheDocument()
    expect(screen.getByText('2 of 30 days with data')).toBeInTheDocument()
    expect(screen.queryByText(/up to date/i)).toBeNull()
  })

  it('gives each coverage square a name and states the gap count in words', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: {
            data: {
              latestDataDate: '2026-09-02',
              earliestDataDate: '2026-04-01',
              daysSinceLatest: 1,
              totalTransactions: 7743,
              coverage30d: [],
            },
          },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)

    expect(
      await screen.findByText(/30 of the last 30 completed days have no data/i)
    ).toBeInTheDocument()
    // Today is in progress, not missing: it is drawn but never counted as a gap,
    // so a cafe with no sales yet this morning is not told it has left a hole.
    expect(screen.getByText(/today is still in progress/i)).toBeInTheDocument()
    const days = screen.getAllByRole('listitem')
    expect(days).toHaveLength(31)
    expect(days[0]).toHaveAccessibleName(/0 transactions/)
    expect(days[30]).toHaveAccessibleName(/^Today: 0 transactions so far$/)
  })
})

describe('Connect upload outcomes are announced', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })
  })

  it('announces a failure as an alert', async () => {
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)

    pickFile(new File(['x'], 'notes.pdf', { type: 'application/pdf' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/upload failed/i)
    expect(alert).toHaveTextContent(/invalid file type/i)
  })

  it('announces success and offers the forecast as the next step', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url === '/transactions/upload') return stageOnly(false)(url)
      if (url === '/uploads/u1/confirm') {
        return Promise.resolve({ data: { stats: { imported: 500, skipped: 0, errors: 0, totalRows: 500 } } })
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent(/import successful/i)
    expect(screen.getByRole('link', { name: /see today's forecast/i })).toHaveAttribute('href', '/today')
  })

  it('describes the import progress as a dialog with a progress bar', async () => {
    mockPost.mockImplementation(() => new Promise(() => {}))

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

    const dialog = await screen.findByRole('dialog', { name: /uploading file/i })
    expect(dialog).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', { name: /import progress/i })
    expect(bar).toHaveAttribute('aria-valuenow', '20')
  })

  it('lets an owner abandon an upload that is still in flight', async () => {
    mockPost.mockImplementation(() => new Promise(() => {}))

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

    await screen.findByRole('dialog', { name: /uploading file/i })
    fireEvent.click(screen.getByRole('button', { name: /cancel upload/i }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText(/drop your sales csv/i)).toBeInTheDocument()
  })
})

describe('Connect mapping wizard lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
      if (url.includes('/transactions/status')) {
        return Promise.resolve({
          data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
        })
      }
      return Promise.reject(new Error('Unknown URL'))
    })
    mockPost.mockImplementation(stageOnly(true))
  })

  it.each([true, false])('only authorises ten credits when selected for this file (%s)', async (allow) => {
    render(<Connect />)
    const optIn = await screen.findByRole('checkbox', { name: /10 credits/i })
    expect(optIn).not.toBeChecked()
    if (allow) fireEvent.click(optIn)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    await screen.findByTestId('column-mapping-wizard')
    const form = mockPost.mock.calls.find(([path]) => path === '/transactions/upload')![1] as FormData
    expect(form.get('mappingCreditLimit')).toBe(allow ? '10' : null)
  })

  it('reopens the auto-matched file with a rejected example and no second commit on review', async () => {
    mockPost.mockImplementation((url: string) => url === '/transactions/upload'
      ? stageOnly(false)(url)
      : Promise.reject({ response: { status: 422, data: { code: 'SEVERE_PARTIAL_IMPORT',
          details: { errors: 10, totalRows: 12, rowErrors: [{ rowNumber: 3, reason: 'Invalid date' }] } } } }))
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'week.csv', { type: 'text/csv' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Review columns' }))
    expect(await screen.findByTestId('column-mapping-wizard')).toHaveTextContent(/Row 3: Invalid date/)
    expect(mockPost.mock.calls.filter(([path]) => path === '/uploads/u1/confirm')).toHaveLength(1)
    expect(screen.queryByText('Upload failed')).not.toBeInTheDocument()
  })

  it('retries a network failure without reusing paid consent', async () => {
    mockPost.mockRejectedValue(new Error('Network Error'))
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    fireEvent.click(screen.getByRole('checkbox', { name: /Use AI if needed/i }))
    const file = new File(['Date,Items,Total'], 'data.csv', { type: 'text/csv' })
    pickFile(file)
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2))
    const retry = mockPost.mock.calls[1][1] as FormData
    expect(retry.get('file')).toEqual(file)
    expect(retry.has('mappingCreditLimit')).toBe(false)
  })

  it('opens the picker from an empty-file error without staging the file again', async () => {
    mockPost.mockRejectedValueOnce({ response: { status: 400, data: { message: 'No transaction rows found.' } } })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    const picker = vi.spyOn(HTMLInputElement.prototype, 'click')
    try {
      pickFile(new File(['Date,Items,Total'], 'empty.csv', { type: 'text/csv' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Choose another file' }))
      expect(picker).toHaveBeenCalledOnce()
      expect(mockPost).toHaveBeenCalledOnce()
    } finally { picker.mockRestore() }
  })

  it('takes the drop zone away while the wizard is open', async () => {
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

    await screen.findByTestId('column-mapping-wizard')
    expect(screen.queryByRole('button', { name: /choose a sales csv or xlsx file/i })).not.toBeInTheDocument()
  })

  it('warns that cancelling throws the staged file away', async () => {

    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

    await screen.findByTestId('column-mapping-wizard')
    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))

    expect(await screen.findByRole('alertdialog', { name: /discard this file/i })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Keep mapping' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(mockDelete).not.toHaveBeenCalled()
    expect(screen.getByTestId('column-mapping-wizard')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard file' }))
    await waitFor(() => expect(screen.queryByTestId('column-mapping-wizard')).not.toBeInTheDocument())

  })

  it('keeps both rejected-row recovery instructions above AA contrast on the warning surface', async () => {
    // css:false stubs CSS imports; read the real palette through the test runner's Node runtime.
    const { readFileSync } = await vi.importActual<{ readFileSync: (file: string, encoding: 'utf8') => string }>('node:fs')
    const themeCss = readFileSync('src/index.css', 'utf8')
    mockPost.mockImplementation((url: string) => url === '/transactions/upload'
      ? stageOnly(false)(url)
      : Promise.resolve({ data: { stats: { imported: 45, skipped: 0, errors: 5, totalRows: 50 }, rowErrors: [{ rowNumber: 4, reason: 'Invalid total' }] } }))
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['Date,Items,Total'], 'partial.csv', { type: 'text/csv' }))
    const instructions = [
      await screen.findByText(/Everything else is in\. Fix the rows below/),
      screen.getByText('Upload History has the full rejected-row report, up to the first 50.'),
    ]
    // Browser axe receipt FB034 measured this composited amber ground. Read the actual theme foreground/alpha,
    // rather than prescribing a class name; the browser regression also checks the live ground and both paragraphs.
    const background = [51, 45, 20]
    const luminance = (rgb: number[]) => rgb.map((value) => value / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
    for (const instruction of instructions) {
      const foreground = [...instruction.classList].flatMap((name) => {
        const utility = /^text-([^/]+)(?:\/(\d+))?$/.exec(name)
        if (!utility) return []
        const color = new RegExp(`--color-${utility[1]}:\\s*#([a-f\\d]{6})`, 'i').exec(themeCss)
        return color ? [{ hex: color[1], alpha: Number(utility[2] ?? 100) / 100 }] : []
      })[0]
      expect(foreground, 'instruction has a known theme foreground').toBeDefined()
      const rgb = [0, 2, 4].map((offset, index) => parseInt(foreground.hex.slice(offset, offset + 2), 16) * foreground.alpha + background[index] * (1 - foreground.alpha))
      const ratio = (luminance(rgb) + 0.05) / (luminance(background) + 0.05)
      expect(ratio, instruction.textContent ?? 'recovery guidance').toBeGreaterThanOrEqual(4.5)
    }
  })

  it('waits for one staged upload deletion before closing an owner discard', async () => {
    let finish!: (value: unknown) => void
    mockDelete.mockImplementation(() => new Promise((resolve) => { finish = resolve }))
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    await screen.findByTestId('column-mapping-wizard')
    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard file' }))
    await waitFor(() => expect(mockDelete).toHaveBeenCalledExactlyOnceWith('/uploads/u1', { params: { stagedOnly: true } }))
    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))
    expect(mockDelete).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('column-mapping-wizard')).toBeInTheDocument()
    finish({ data: { success: true } })
    await waitFor(() => expect(screen.queryByTestId('column-mapping-wizard')).not.toBeInTheDocument())
  })

  it('keeps the wizard and a retryable explanation when staged deletion fails', async () => {
    mockDelete.mockRejectedValue({ response: { status: 503, data: { message: 'Could not discard this file. Try again.' } } })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    await screen.findByTestId('column-mapping-wizard')
    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard file' }))
    expect(await screen.findByText('Could not discard this file. Try again.')).toBeInTheDocument()
    expect(screen.getByTestId('column-mapping-wizard')).toBeInTheDocument()
  })

  it('truthfully closes a manager mapping without attempting an owner-only delete', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'm1', role: 'manager' } })
      if (url.includes('/transactions/status')) return Promise.resolve({ data: { data: { totalTransactions: 0, coverage30d: [] } } })
      return Promise.reject(new Error('Unknown URL'))
    })
    render(<Connect />)
    await screen.findByText(/drop your sales csv/i)
    pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))
    await screen.findByTestId('column-mapping-wizard')
    fireEvent.click(screen.getByRole('button', { name: /cancel mapping/i }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/stay in Upload History.*owner can remove/i)
    fireEvent.click(screen.getByRole('button', { name: 'Finish later' }))
    expect(mockDelete).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByTestId('column-mapping-wizard')).not.toBeInTheDocument())
  })
})

describe('Connect slow-import recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('does not call a still-running import a failure', async () => {
    vi.useFakeTimers()
    try {
      mockGet.mockImplementation((url: string) => {
        if (url.includes('/auth/me')) return Promise.resolve({ data: { id: 'u1', role: 'owner' } })
        if (url.includes('/transactions/status')) {
          return Promise.resolve({
            data: { data: { latestDataDate: null, earliestDataDate: null, daysSinceLatest: null, totalTransactions: 0, coverage30d: [] } },
          })
        }
        if (url === '/uploads/u1') {
          return Promise.resolve({ data: { upload: { _id: 'u1', status: 'parsing', stats: {}, dateRange: {} } } })
        }
        return Promise.reject(new Error('Unknown URL'))
      })
      mockPost.mockImplementation((url: string) => {
        if (url === '/transactions/upload') return stageOnly(false)(url)
        if (url === '/uploads/u1/confirm') {
          return Promise.reject({ response: { status: 504 }, message: 'timeout' })
        }
        return Promise.reject(new Error('Unknown URL'))
      })

      render(<Connect />)
      await vi.advanceTimersByTimeAsync(0)
      pickFile(new File(['a,b'], 'data.csv', { type: 'text/csv' }))

      // The whole backoff window, plus slack. Advanced in slices so timers
      // scheduled by an awaited step are picked up by the next slice.
      for (let i = 0; i < 40; i++) await vi.advanceTimersByTimeAsync(5_000)

      expect(screen.getByText(/still importing/i)).toBeInTheDocument()
      expect(screen.getByText(/Do not upload it again/i)).toBeInTheDocument()
      expect(screen.queryByText(/upload failed/i)).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

})
