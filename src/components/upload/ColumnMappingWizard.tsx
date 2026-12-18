import { useEffect, useState, type ReactNode } from 'react'
import { DialogArt } from '@/components/ui/DialogArt'
import type { ColumnMapping, ItemsMode } from '@/types/upload'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useColumnMapping } from '@/components/upload/mapping/useColumnMapping'
import { type Props, CANONICAL_FIELDS } from '@/components/upload/mapping/mappingFields'

export function ColumnMappingWizard(props: Props) {
  const model = useColumnMapping(props)
  const {
    open, headers, preview, errorMessage, assistiveNotice, title, description, confirmLabel,
    onConfirm, onCancel, setMapping, itemsMode, setItemsMode, isConfirming, setIsConfirming,
    mountedRef, dialogRef, receiptRequired, headersMissing, trapTab, effectiveMapping,
    duplicateFields, requiredOk, receiptRequirementMessage, duplicateMappingMessage,
  } = model

  if (!open) return null

  const setField = (key: keyof ColumnMapping, value: string | undefined) =>
    setMapping((m) => ({ ...m, [key]: value || undefined }))

  const handleConfirm = async () => {
    if (!requiredOk || isConfirming) return
    setIsConfirming(true)
    try {
      await onConfirm(effectiveMapping, itemsMode)
    } finally {
      if (mountedRef.current) setIsConfirming(false)
    }
  }

  // The owner picks a column by name, and two columns can share one ("Total" gross and "Total (2)" net).
  // Showing the first value the chosen column holds is what lets them see which money they are importing.
  const firstValue = (column?: string): string | undefined => {
    if (!column) return undefined
    for (const row of preview) {
      const value = row[column]
      if (value != null && String(value).trim() !== '') return String(value)
    }
    return undefined
  }

  const describedBy = (key: keyof ColumnMapping) => {
    const ids: string[] = []
    if (key === 'receiptId' && receiptRequirementMessage) ids.push('mapping-receipt-required')
    if (duplicateFields.has(key)) ids.push('mapping-duplicate-columns')
    if (firstValue(effectiveMapping[key]) !== undefined) ids.push(`mapping-${key}-sample`)
    return ids.length > 0 ? ids.join(' ') : undefined
  }

  // Time and receipt ID stay beside the required fields. Never conceal
  // a suggested value or a duplicate the owner has to resolve.
  const primary = CANONICAL_FIELDS.filter(({ key, required }) => required || key === 'time' || key === 'receiptId')
  const extras = CANONICAL_FIELDS.filter(field => !primary.includes(field))
  const showExtras = itemsMode === 'line-per-row' || extras.some(({ key }) => Boolean(effectiveMapping[key]))
  const field = ({ key, label, required }: typeof CANONICAL_FIELDS[number]) => {
    const fieldRequired = required || (key === 'receiptId' && receiptRequired)
    const invalid = duplicateFields.has(key) || (key === 'receiptId' && Boolean(receiptRequirementMessage))
    return (
      <div key={key} className="mapping-row">
        <label htmlFor={`mapping-${key}`} className="text-sm text-text self-center">
          {label}{fieldRequired && <span className="text-guava-red-text"> *</span>}
        </label>
        <div className="flex flex-col gap-1 min-w-0">
          <select
            id={`mapping-${key}`}
            className="bg-sheet border border-border rounded-lg px-2 py-1 text-sm"
            value={effectiveMapping[key] || ''}
            aria-required={fieldRequired || undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy(key)}
            onChange={(e) => setField(key, e.target.value)}
          >
            <option value="">— none —</option>
            {headers.map((h, index) => (
              <option key={`${h}-${index}`} value={h}>{h}</option>
            ))}
          </select>
          {firstValue(effectiveMapping[key]) !== undefined && (
            <span id={`mapping-${key}-sample`} className="text-xs text-muted break-words">
              Reads {firstValue(effectiveMapping[key])}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 bg-dim flex items-start justify-center p-4 overflow-auto">
      <Card
        ref={dialogRef}
        className="column-sheet max-w-3xl w-full my-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="column-mapping-title"
        tabIndex={-1}
        onKeyDown={trapTab}
      >
        <CardHeader>
          <CardTitle id="column-mapping-title" className="dialog-title"><DialogArt name="receipt" />{title}</CardTitle>
          <p className="text-sm text-muted">{description}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {assistiveNotice && (
            <div className="rounded-lg border border-guava-red/25 bg-guava-red/10 px-3 py-2 text-sm text-text" role="status">
              {assistiveNotice}
            </div>
          )}
          {headersMissing && (
            <div className="rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3 py-2 text-sm text-guava-yellow" role="alert">
              The original column headers for this file are no longer stored, so there is nothing to
              map. Upload the file again to change how its columns are read.
            </div>
          )}
          <div className="mapping-core">
            {primary.map(field)}
          </div>
          <div className="mapping-mode">
            <label htmlFor="items-mode" className="text-sm text-text mr-3">Items mode:</label>
            <select
              id="items-mode"
              className="bg-sheet border border-border rounded-lg px-2 py-1 text-sm"
              value={itemsMode}
              onChange={(e) => setItemsMode(e.target.value as ItemsMode)}
            >
              <option value="packed">Packed (one row per receipt)</option>
              <option value="line-per-row">Line-per-row (one row per item)</option>
            </select>
          </div>

          <OptionalColumns suggest={showExtras}>{extras.map(field)}</OptionalColumns>

          {preview.length > 0 && (
            <div className="text-xs text-muted">
              <p className="mb-2">Preview (first {preview.length} rows):</p>
              <div className="divide-y border rounded-xl px-3">
                {preview.map((row, i) => (
                  <details key={i}>
                    <summary className="cursor-pointer py-3 font-medium text-text">Sample row {i + 1}</summary>
                    <dl className="space-y-2 pb-3">
                      {headers.map((h, index) => (
                        <div key={index} className="grid grid-cols-2 gap-3 [overflow-wrap:anywhere]">
                          <dt>{h}</dt><dd className="text-text">{row[h] || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                ))}
              </div>
            </div>
          )}

          {receiptRequirementMessage && (
            <div
              id="mapping-receipt-required"
              className="rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3 py-2 text-sm text-guava-yellow"
              role="alert"
            >
              {receiptRequirementMessage}
            </div>
          )}

          {duplicateMappingMessage && (
            <div
              id="mapping-duplicate-columns"
              className="rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3 py-2 text-sm text-guava-yellow"
              role="alert"
            >
              {duplicateMappingMessage}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
              {errorMessage}
            </div>
          )}

          <div className="mapping-actions flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel}>Cancel</Button>
            <Button
              variant="success"
              disabled={!requiredOk || isConfirming}
              onClick={handleConfirm}
            >
              {isConfirming ? 'Importing...' : confirmLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Opens itself for a suggestion or a duplicate, but never closes under the owner: a controlled `open` snapped the
// section shut the moment its last mapped column was cleared, mid-edit. Its own component, so its state sits below
// the wizard's early return.
function OptionalColumns({ suggest, children }: { suggest: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(suggest)
  useEffect(() => { if (suggest) setOpen(true) }, [suggest])
  return (
    <details className="mapping-more" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Optional columns</summary>
      {children}
    </details>
  )
}
