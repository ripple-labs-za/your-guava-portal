import type { ColumnMapping, ItemsMode } from '@/types/upload'

export const CANONICAL_FIELDS: { key: keyof ColumnMapping; label: string; required: boolean }[] = [
  { key: 'date', label: 'Date', required: true },
  { key: 'items', label: 'Items / Description', required: true },
  { key: 'total', label: 'Total amount', required: true },
  { key: 'time', label: 'Time', required: false },
  { key: 'receiptId', label: 'Receipt ID', required: false },
  { key: 'tip', label: 'Tip', required: false },
  { key: 'discount', label: 'Discount', required: false },
  { key: 'paymentMethod', label: 'Payment method', required: false },
  { key: 'status', label: 'Status', required: false },
  { key: 'quantity', label: 'Quantity (line-per-row mode)', required: false },
]

export const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const DEFAULT_TITLE = 'Map your CSV columns'
export const DEFAULT_DESCRIPTION =
  "We couldn't auto-detect your file format. Match each canonical field on the left to the column from your CSV on the right. Required fields are marked with *."

export interface Props {
  open: boolean
  headers: string[]
  preview: Record<string, string>[]
  /** May be absent: an upload staged from an unknown format has no mapping yet. */
  initialMapping?: ColumnMapping
  initialItemsMode: ItemsMode
  errorMessage?: string | null
  assistiveNotice?: string | null
  title?: string
  description?: string
  confirmLabel?: string
  onConfirm: (mapping: ColumnMapping, itemsMode: ItemsMode) => void | Promise<void>
  onCancel: () => void
}
