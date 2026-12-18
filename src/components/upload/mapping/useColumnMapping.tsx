import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ColumnMapping, ItemsMode } from '@/types/upload'
import { FOCUSABLE, DEFAULT_TITLE, DEFAULT_DESCRIPTION, type Props } from '@/components/upload/mapping/mappingFields'

export function useColumnMapping({
  open,
  headers,
  preview,
  initialMapping,
  initialItemsMode,
  errorMessage,
  assistiveNotice,
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  confirmLabel = 'Confirm and import',
  onConfirm,
  onCancel,
}: Props) {
  // Default at the boundary rather than trusting the caller. This component is
  // handed data straight off the API, and Object.entries(undefined) threw the
  // whole wizard into the error boundary when an unmapped upload was resumed.
  const [mapping, setMapping] = useState<ColumnMapping>(initialMapping ?? {})
  const [itemsMode, setItemsMode] = useState<ItemsMode>(initialItemsMode)
  const [isConfirming, setIsConfirming] = useState(false)
  const mountedRef = useRef(true)
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const receiptRequired = itemsMode === 'line-per-row'
  const headersMissing = headers.length === 0

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!open) return
    // Captured once. The effect used to re-run on every parent render (onCancel
    // is a fresh arrow each time), and each re-run re-recorded the *dialog* as
    // the element to restore to, losing the real trigger and yanking focus back
    // out of whichever select the user was operating.
    if (!restoreFocusRef.current && document.activeElement instanceof HTMLElement) {
      restoreFocusRef.current = document.activeElement
    }
    dialogRef.current?.focus()
    return () => {
      restoreFocusRef.current?.focus()
      restoreFocusRef.current = null
    }
  }, [open])

  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel
  const confirmingRef = useRef(isConfirming)
  confirmingRef.current = isConfirming

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmingRef.current) cancelRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Tab used to walk straight out of the modal onto the Data Health drop zone
  // behind the overlay -- which could stage a second file while this dialog
  // still held the first file's mapping.
  const trapTab = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
    if (!focusables || focusables.length === 0) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const active = document.activeElement
    if (event.shiftKey && active === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }, [])

  const knownHeaders = useMemo(() => new Set(headers), [headers])

  // A column name that is not in this file's headers is not a mapping, it is a
  // leftover from a different file. Treating it as set let Confirm stay enabled
  // over a form whose every select rendered blank.
  const effectiveMapping = useMemo(() => {
    const next: ColumnMapping = {}
    for (const [key, value] of Object.entries(mapping)) {
      if (typeof value === 'string' && knownHeaders.has(value)) {
        next[key as keyof ColumnMapping] = value
      }
    }
    return next
  }, [mapping, knownHeaders])

  const duplicateColumns = useMemo(() => {
    const fieldsByColumn = new Map<string, (keyof ColumnMapping)[]>()
    for (const [key, value] of Object.entries(effectiveMapping)) {
      if (!value) continue
      fieldsByColumn.set(value, [...(fieldsByColumn.get(value) || []), key as keyof ColumnMapping])
    }
    const reused: string[] = []
    for (const [column, fields] of fieldsByColumn) {
      if (fields.length < 2) continue
      // A single combined "Date/Time" column legitimately serves both fields,
      // and a large share of POS exports have no other shape. Blocking it read
      // as "your file is unsupported".
      const combinedTimestamp = fields.length === 2 && fields.includes('date') && fields.includes('time')
      if (combinedTimestamp) continue
      reused.push(column)
    }
    return reused
  }, [effectiveMapping])

  const duplicateFields = useMemo(() => {
    const flagged = new Set<keyof ColumnMapping>()
    for (const [key, value] of Object.entries(effectiveMapping)) {
      if (value && duplicateColumns.includes(value)) flagged.add(key as keyof ColumnMapping)
    }
    return flagged
  }, [duplicateColumns, effectiveMapping])

  const requiredOk = useMemo(
    () => Boolean(
      !headersMissing &&
      effectiveMapping.date &&
      effectiveMapping.items &&
      effectiveMapping.total &&
      (!receiptRequired || effectiveMapping.receiptId) &&
      duplicateColumns.length === 0
    ),
    [duplicateColumns.length, effectiveMapping, headersMissing, receiptRequired]
  )
  const receiptRequirementMessage = receiptRequired && !effectiveMapping.receiptId
    ? 'Receipt ID is required for line-per-row imports.'
    : null
  const duplicateMappingMessage = duplicateColumns.length > 0
    ? `Each field needs its own source column. Reused: ${duplicateColumns.join(', ')}.`
    : null

  return {
    open, headers, preview, errorMessage, assistiveNotice, title, description, confirmLabel,
    onConfirm, onCancel, setMapping, itemsMode, setItemsMode, isConfirming, setIsConfirming,
    mountedRef, dialogRef, receiptRequired, headersMissing, trapTab, effectiveMapping,
    duplicateFields, requiredOk, receiptRequirementMessage, duplicateMappingMessage,
  } as const
}
