export const formatCompactNumber = (value?: number) => {
  if (typeof value !== 'number') return '...'
  return value.toLocaleString('en-ZA')
}

export const initialsFor = (name?: string | null, email?: string | null) => {
  const source = (name || email || 'User').trim()
  const words = source.includes('@') ? [source[0]] : source.split(/\s+/)
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join('')
}
