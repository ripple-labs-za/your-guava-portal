import { describe, it, expect } from 'vitest'
import { mappingAssistNotice, rowsAddedLine, savedMappingNotice, skippedRowSentences, uploadStatusView } from './uploadMessages'

describe('skippedRowSentences', () => {
  it('words a reason the page has no copy for, so a later reason is never silent', () => {
    expect(skippedRowSentences({ receipt_conflict: 3 })).toEqual(['3 rows were skipped (receipt conflict).'])
  })

  it('explains duplicates the overlap sentence does not cover, and only those', () => {
    const sentences = skippedRowSentences({ duplicate: 5 }, { rows: 3, uploads: [{ uploadId: 'a', fileName: 'a.csv', rows: 3 }] })
    expect(sentences).toEqual([
      '3 sales were already in Your Guava from a.csv, so they were skipped rather than counted twice.',
      '2 rows were already imported earlier, so they were not counted twice.',
    ])
  })

  it('says nothing when nothing was skipped', () => {
    expect(skippedRowSentences({})).toEqual([])
    expect(skippedRowSentences(undefined, { rows: 0, uploads: [] })).toEqual([])
    expect(skippedRowSentences({ duplicate: 0, refund_netted: 0 })).toEqual([])
  })
})

describe('savedMappingNotice', () => {
  it('names the columns the saved mapping expected and this file lacks', () => {
    expect(savedMappingNotice({ status: 'did_not_fit', reason: 'missing_columns', missingColumns: ['Status', 'Tip'] })).toBe(
      "Your saved column mapping doesn't fit this file: it has no Status, Tip columns. Check each field before importing; " +
      'the columns you confirm become the saved mapping.'
    )
  })

  it('says the header row changed when every saved column is still there', () => {
    expect(savedMappingNotice({ status: 'did_not_fit', reason: 'headers_changed', missingColumns: [] })).toMatch(
      /columns differ from the file your saved mapping came from/i
    )
  })

  it('says the saved mapping never covered the required fields when nothing is missing', () => {
    expect(savedMappingNotice({ status: 'did_not_fit', reason: 'incomplete', missingColumns: [] })).toMatch(
      /does not say which columns hold every required field/i
    )
  })

  it('says nothing when the saved mapping applied or there is none', () => {
    expect(savedMappingNotice({ status: 'applied', missingColumns: [] })).toBeNull()
    expect(savedMappingNotice({ status: 'none', missingColumns: [] })).toBeNull()
    expect(savedMappingNotice(undefined)).toBeNull()
  })
})

describe('mappingAssistNotice', () => {
  it.each([
    ['usage_limit_reached', /last 24 hours.*Nothing was charged/],
    ['permission_required', /cannot spend Guava Credits/],
    ['provider_unavailable', /could not suggest matches.*Nothing was charged/],
  ] as const)('explains %s', (reason, copy) => {
    expect(mappingAssistNotice({ mappingAssistedByAi: false, mappingAiUnavailableReason: reason })).toMatch(copy)
  })
  it('distinguishes free column matching from a provider failure', () => {
    expect(mappingAssistNotice({ mappingAiUnavailableReason: 'not_requested' })).toMatch(/AI matching was not used/)
  })

  it('reports the credits an AI mapping used', () => {
    expect(mappingAssistNotice({ mappingAssistedByAi: true, mappingCreditsUsed: 10 }))
      .toMatch(/used 10 Guava Credits/)
  })

  it('tells the owner why AI did not map the file and that nothing was charged', () => {
    expect(mappingAssistNotice({ mappingAssistedByAi: false, mappingAiUnavailableReason: 'insufficient_credits' }))
      .toMatch(/needs 10 Guava Credits.*Nothing was charged/)
    expect(mappingAssistNotice({ mappingAssistedByAi: false, mappingAiUnavailableReason: 'rate_limited' }))
      .toMatch(/paused for up to a minute.*Nothing was charged/)
    expect(mappingAssistNotice({ mappingAssistedByAi: false, mappingAiUnavailableReason: 'sensitive_headers' }))
      .toMatch(/customer data/)
  })

  it('says nothing when there is nothing to say', () => {
    expect(mappingAssistNotice({ mappingAssistedByAi: false, mappingAiUnavailableReason: null })).toBeNull()
  })
})

// Q-14: a duplicate import reads the same on Data Health's history and on the upload's own page.
describe('uploadStatusView', () => {
  const DUPLICATE = 'No new transactions were imported; every valid row already exists'
  const zero = { imported: 0, skipped: 0, errors: 0, totalRows: 0 }

  it('calls a whole-file duplicate "Already imported" in a neutral tone, never Failed', () => {
    expect(uploadStatusView({ status: 'failed', stats: zero, errorMessage: DUPLICATE })).toEqual({ tone: 'secondary', label: 'Already imported' })
  })

  it('keeps a real failure red', () => {
    expect(uploadStatusView({ status: 'failed', stats: zero, errorMessage: 'No transaction rows found in this upload' }))
      .toEqual({ tone: 'destructive', label: 'Failed' })
  })

  it('keeps an import that added rows as Imported, even when a later remap was refused as a duplicate', () => {
    const stats = { imported: 4, skipped: 0, errors: 0, totalRows: 4 }
    expect(uploadStatusView({ status: 'completed', stats, errorMessage: 'Every valid row already exists in another upload; remap would leave this upload empty' }))
      .toEqual({ tone: 'success', label: 'Imported' })
  })

  it('says "No new rows" for a completed import that added nothing for another reason', () => {
    expect(uploadStatusView({ status: 'completed', stats: { ...zero, skipped: 2, totalRows: 2 } })).toEqual({ tone: 'secondary', label: 'No new rows' })
  })
})

describe('rowsAddedLine', () => {
  it('explains a partial import in one line', () => {
    const stats = { imported: 2, skipped: 3, errors: 0, totalRows: 5, skippedByReason: { duplicate: 3 } }
    expect(rowsAddedLine({ status: 'completed', stats })).toBe('2 of 5 rows added; 3 already imported.')
  })

  it('names every reason, unread rows included, and the rows no reason covers', () => {
    const stats = { imported: 4, skipped: 5, errors: 1, totalRows: 10, skippedByReason: { duplicate: 2, in_file_duplicate: 1, status_not_approved: 1 } }
    expect(rowsAddedLine({ status: 'completed', stats }))
      .toBe('4 of 10 rows added; 2 already imported, 1 repeated in the file, 1 not a completed sale, 1 skipped, 1 could not be read.')
  })

  it('says a whole-file duplicate added nothing because it was already imported', () => {
    expect(rowsAddedLine({ status: 'failed', stats: { imported: 0, skipped: 0, errors: 0, totalRows: 0 }, errorMessage: 'No new transactions were imported; every valid row already exists' }))
      .toBe('No rows added: every sale in this file was already imported.')
  })

  it('says all rows were added when none were skipped, and nothing for unfinished uploads', () => {
    expect(rowsAddedLine({ status: 'completed', stats: { imported: 4, skipped: 0, errors: 0, totalRows: 4 } })).toBe('All 4 rows added.')
    expect(rowsAddedLine({ status: 'pending_mapping', stats: { imported: 0, skipped: 0, errors: 0, totalRows: 0 } })).toBeNull()
  })
})
