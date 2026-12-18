import { DialogArt } from '@/components/ui/DialogArt'
import { Loader2 } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { ColumnMappingWizard } from '@/components/upload/ColumnMappingWizard'
import { deleteUploadConsequence, overlapNotice, readmissionOutcome } from '@/lib/uploadMessages'
import { readApiError } from '@/lib/apiErrors'
import { confirmUpload, reviewMessage } from '@/lib/uploads'
import type { ColumnMapping, ItemsMode } from '@/types/upload'
import { type useReceipt } from '@/pages/receipts/useReceipt'
import { extractApiError } from '@/pages/receipts/receiptTools'

export function ReceiptDialogs({ model }: { model: ReturnType<typeof useReceipt> }) {
  const {
    navigate, upload, setDetailReloadToken, deleting, showDeleteConfirm, setShowDeleteConfirm,
    deleteError, overlaps, overlapsMore, deleteOutcome, setRemapOutcome, remapping,
    setRemapping, showRemapConfirm, setShowRemapConfirm, setRemapError, completing,
    setCompleting, setCompleteError, setAlreadyImported, deleteDialogRef, remapDialogRef,
    saveRemapping, handleDelete,
  } = model
  if (!upload) return null
  return (
    <>
      {model.decision.panel}
      {showRemapConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 py-6">
          <div
            ref={remapDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="remap-upload-title"
            tabIndex={-1}
            className="dialog-panel w-full max-w-md rounded-xl border border-border bg-surface p-5"
          >
            <h2 id="remap-upload-title" className="dialog-title text-text">
              <DialogArt name="receipt" />
              Re-import this file with different columns?
            </h2>
            <p className="mt-2 text-sm text-muted">
              Re-importing deletes the {upload.stats.imported.toLocaleString('en-ZA')} transaction
              {upload.stats.imported === 1 ? '' : 's'} currently linked to {upload.fileName} and reads
              the file again using the columns you choose. Forecasts for those days are refreshed.
              This cannot be undone.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setShowRemapConfirm(false)}>Cancel</Button>
              <Button onClick={() => { setShowRemapConfirm(false); setRemapping(true) }}>Choose columns</Button>
            </div>
          </div>
        </div>
      )}

      {/* Resuming a staged upload. The backend already holds the file, its headers
          and its sample rows, and POST /uploads/:id/confirm is the same call Data
          Health makes - the only thing that was missing was a way back to it once
          the wizard had been closed. The uploadId lived in Connect's React state,
          so a reload stranded the upload permanently. */}
      {completing && upload && (
        <ColumnMappingWizard
          errorMessage={model.completeError}
          open
          headers={upload.headers ?? []}
          preview={upload.sampleRows || []}
          initialMapping={upload.columnMapping ?? {}}
          initialItemsMode={upload.itemsMode}
          title="Finish importing this file"
          description="Match your columns and import. Required fields are marked with *."
          confirmLabel="Import with these columns"
          onCancel={() => { setCompleteError(null); setCompleting(false) }}
          onConfirm={async (mapping: ColumnMapping, itemsMode: ItemsMode) => {
            try {
              setCompleteError(null)
              await confirmUpload(upload._id, mapping, itemsMode, {
                onPartialImport: model.decision.askPartial,
              })
              setCompleting(false)
              setDetailReloadToken((current) => current + 1)
            } catch (err: unknown) {
              // Someone finished this import first with other columns (BE-13-T02): offer the upload as it now is.
              if (readApiError(err).code === 'MAPPING_ALREADY_COMMITTED') {
                setCompleting(false)
                setAlreadyImported(true)
                return
              }
              const review = reviewMessage(err)
              if (review) {
                setCompleteError(review)
                return
              }
              setCompleteError(extractApiError(err, 'Import failed. Check the column choices and try again.'))
              setCompleting(false)
            }
          }}
        />
      )}

      {remapping && upload && (
        <ColumnMappingWizard
          errorMessage={model.remapError}
          open
          // The old fallback offered the columns the user had already mapped,
          // which can never contain the one they got wrong -- and an empty
          // `headers` array from Mongoose is truthy, so it never even ran.
          headers={upload.headers ?? []}
          preview={upload.sampleRows || []}
          initialMapping={upload.columnMapping ?? {}}
          initialItemsMode={upload.itemsMode}
          title="Change how this file's columns are read"
          description={`Re-importing replaces the ${upload.stats.imported.toLocaleString('en-ZA')} transaction${upload.stats.imported === 1 ? '' : 's'} currently linked to this upload. Required fields are marked with *.${upload.posType === 'wizard' ? ' The columns you choose also become the saved mapping for your next uploads.' : ''}`}
          confirmLabel="Re-import with these columns"
          onCancel={() => {
            setRemapError(null)
            setRemapping(false)
          }}
          onConfirm={async (mapping: ColumnMapping, itemsMode: ItemsMode) => {
            try {
              setRemapError(null)
              const remapped = readmissionOutcome(await saveRemapping(mapping, itemsMode))
              setRemapOutcome(remapped ? remapped.replace(/^Upload deleted\. /, '') : null)
              setRemapping(false)
              // A hard reload threw away every bit of context about what had
              // just changed. Re-fetching shows the new stats in place.
              setDetailReloadToken((current) => current + 1)
            } catch (err: unknown) {
              const review = reviewMessage(err)
              if (review) {
                setRemapError(review)
                return
              }
              setRemapError(extractApiError(err, 'Re-map failed. Check the column choices and try again.'))
              setRemapping(false)
            }
          }}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 py-6">
          <div
            ref={deleteDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-upload-title"
            tabIndex={-1}
            className="dialog-panel w-full max-w-md rounded-xl border border-border bg-surface p-5"
          >
            <div className="flex items-start gap-3">
              <DialogArt name="remove" />
              <div className="min-w-0 flex-1">
                <h2 id="delete-upload-title" className="text-lg font-semibold text-text">
                  Delete upload?
                </h2>
                {deleteOutcome ? (
                  <p role="status" className="mt-1 text-sm text-text">{deleteOutcome}</p>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-muted">
                      {deleteUploadConsequence(upload.fileName, upload.stats.imported)}
                    </p>
                    {overlapNotice(overlaps, overlapsMore) && (
                      <p className="mt-2 text-sm text-muted">{overlapNotice(overlaps, overlapsMore)}</p>
                    )}
                  </>
                )}
                {deleteError && (
                  <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                    {deleteError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {deleteOutcome ? (
                <Button onClick={() => navigate('/data-health')}>Back to Data Health</Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={deleting}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleDelete} disabled={deleting}>
                    {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Delete upload
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
