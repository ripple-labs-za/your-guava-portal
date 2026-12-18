

// bcrypt truncates at 72 bytes, so the backend rejects anything longer rather
// than silently ignoring the tail. A generated passphrase can cross that line,
// and the rule has to be visible while the password is being chosen.
export const MAX_PASSWORD_BYTES = 72
export const MIN_PASSWORD_LENGTH = 8
export const PASSWORD_HELP_ID = 'signup-password-help'
export const ERROR_ID = 'signup-error'
export const SUPPORT_EMAIL = 'support@yourguava.co.za'

export const passwordBytes = (value: string) => new TextEncoder().encode(value).length

type RegistrationErrorPayload = {
  code?: string
  email?: string
  message?: string
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null

export const registrationErrorPayload = (error: unknown): RegistrationErrorPayload | null => {
  const errorRecord = asRecord(error)
  const responseRecord = asRecord(errorRecord?.response)
  const responseData = asRecord(responseRecord?.data)
  const nestedData = asRecord(responseData?.data)
  const payload = nestedData || responseData || errorRecord
  if (!payload) return null

  return {
    code: typeof payload.code === 'string' ? payload.code : undefined,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    message: typeof payload.message === 'string' ? payload.message : undefined,
  }
}
