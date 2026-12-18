

export type Tab = 'review' | 'menu' | 'hidden'
export type Notice = { type: 'success' | 'error'; message: string } | null

export const SEARCH_DEBOUNCE_MS = 300
export const menuKey = (page: number, q: string) => `${page}|${q}`

// Statuses the server can only have produced before any metering ran, so the
// "no credits were charged" promise is safe to keep for them. A timeout or a
// dropped connection tells us nothing about whether the server finished.
export const PRE_CHARGE_REJECTION_STATUSES = [400, 402, 403, 422, 429]

export function apiError(err: unknown, fallback: string) {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
    if (msg) return msg
  }
  return fallback
}

export function responseStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'response' in err) {
    return (err as { response?: { status?: number } }).response?.status
  }
  return undefined
}
