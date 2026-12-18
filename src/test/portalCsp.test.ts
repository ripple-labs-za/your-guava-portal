import { expect, it } from 'vitest'
import config from '../../vercel.json'

const policy = config.headers.find(rule => rule.source === '/(.*)')?.headers
  .find(header => header.key.toLowerCase() === 'content-security-policy')?.value

it.each([
  ['style-src', ["'self'", "'unsafe-inline'"]],
  ['font-src', ["'self'", 'data:']],
  ['img-src', ["'self'", 'data:']],
] as const)('keeps %s local on all portal routes', (name, sources) => {
  const directives = policy?.split(';').map(value => value.trim().split(/\s+/))
  expect(directives?.filter(([key]) => key === name)).toEqual([[name, ...sources]])
})
