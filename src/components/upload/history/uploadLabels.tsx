import type { Upload } from '@/types/upload'

export const PAGE_SIZE = 20

export interface UploadsPagination {
  total: number
  page: number
  limit: number
  pages: number
}

// The status words and the duplicate rule live in uploadMessages so this card and UploadDetail say the same
// thing about the same file (Q-14); re-exported for the callers that import them from here.
export { isDuplicateUploadMessage, statusLabel } from '@/lib/uploadMessages'

export const MAPPING_SOURCE_LABEL: Record<NonNullable<Upload['mappingSource']>, string> = {
  yoco: 'POS preset',
  saved: 'Saved mapping',
  ai: 'AI mapping',
  manual: 'Manual mapping',
  none: 'Not mapped',
}

/**
 * How the columns were matched, in the owner's terms.
 *
 * This column used to read 'Mapped' for everything that was not a Yoco export -
 * a saved mapping, an AI guess, a mapping the owner typed by hand, and an
 * upload that was never mapped at all all looked identical. Uploads staged
 * before mappingSource was recorded fall back to the old two-way split.
 */
export const uploadSourceLabel = (upload: Pick<Upload, 'mappingSource' | 'posType'>) =>
  upload.mappingSource
    ? MAPPING_SOURCE_LABEL[upload.mappingSource]
    : upload.posType === 'yoco'
      ? 'POS preset'
      : 'Mapped'

// Every row's link reads "View", so on a long history a screen-reader user hears
// "View" 20-odd times with nothing to tell the rows apart. Keep "View" as the
// first word (SC 2.5.3 Label in Name) and append the file and upload date.
export const viewLinkLabel = (upload: Pick<Upload, 'fileName' | 'createdAt'>) =>
  `View import of ${upload.fileName}, uploaded ${new Date(upload.createdAt).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
  })}`
