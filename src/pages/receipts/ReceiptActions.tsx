import { Download, RefreshCw, Trash2 } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import api from '@/lib/api'
import { API_ERROR_COPY } from '@/lib/apiErrors'
import type { UploadOverlap } from '@/types/upload'
import { type useReceipt } from '@/pages/receipts/useReceipt'

export function ReceiptActions({ model }: { model: ReturnType<typeof useReceipt> }) {
  const {
    id, user, upload, downloadUrl, tab, setDetailReloadToken, deleting, setShowDeleteConfirm,
    deleteError, setDeleteError, setOverlaps, setOverlapsMore, setDeleteOutcome, remapOutcome,
    overlapsRequestRef, setShowRemapConfirm, remapError, setRemapError, setCompleting,
    completeError, setCompleteError, alreadyImported, setAlreadyImported,
  } = model
  if (!upload) return null
  return (
    <>
      {tab === 'file' && (
        <Card>
          <CardContent className="space-y-3">
            {/* An empty href resolves to the current URL, so this button used
                to open a second copy of this page in a new tab and call it a
                download. */}
            {downloadUrl ? (
              <>
                <p className="text-sm text-muted">
                  Download the original file you uploaded. The link is signed and expires about 15
                  minutes after the page loads — refresh it if the download fails.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="success">
                    <a href={downloadUrl} target="_blank" rel="noreferrer">
                      <Download className="w-4 h-4" /> Download {upload.fileName}
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setDetailReloadToken((current) => current + 1)}
                  >
                    <RefreshCw className="w-4 h-4" /> Refresh download link
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted">
                  The original file is not available to download. It may have been removed from
                  storage, or the signed link could not be created.
                </p>
                <Button variant="outline" onClick={() => setDetailReloadToken((current) => current + 1)}>
                  <RefreshCw className="w-4 h-4" /> Try again
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="pt-4 border-t border-border">
        {/* Re-mapping is only possible once a first mapping has been
            committed. Offering it for a pending_mapping upload produced a
            guaranteed "Cannot remap while pending_mapping" from the API. */}
        {alreadyImported && (
          <div role="alert" className="mb-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
            <p className="font-medium text-text">{API_ERROR_COPY.MAPPING_ALREADY_COMMITTED.title}</p>
            <p className="mt-1 text-muted">{API_ERROR_COPY.MAPPING_ALREADY_COMMITTED.body}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => { setAlreadyImported(false); setDetailReloadToken((current) => current + 1) }}
            >
              Reload this upload
            </Button>
          </div>
        )}
        {remapOutcome && <p role="status" className="text-sm text-muted mb-3">{remapOutcome}</p>}
        {upload.status === 'pending_mapping' ? (
          <>
            <p className="mb-3 text-sm text-muted">
              This upload was staged but its columns were never confirmed, so nothing was
              imported. The file is still here — finish the mapping to import it.
            </p>
            {!model.completing && completeError && (
              <p role="alert" className="mb-3 text-sm text-guava-red-text">{completeError}</p>
            )}
            <Button
              size="sm"
              className="mr-2"
              onClick={() => { setCompleteError(null); setCompleting(true) }}
            >
              Complete mapping
            </Button>
          </>
        ) : user?.role === 'owner' ? (
          <Button variant="outline" size="sm" className="mr-2" onClick={() => { setRemapError(null); setShowRemapConfirm(true) }}>
            Re-map columns
          </Button>
        ) : (
          <p className="mb-3 text-sm text-muted">
            Only the account owner can re-map an imported upload, because it replaces every row it imported.
          </p>
        )}
        {user?.role === 'owner' && (
          <Button
            variant="ghost"
            size="sm"
            className="text-guava-red-text"
            onClick={() => {
              setDeleteError(null)
              setDeleteOutcome(null)
              setShowDeleteConfirm(true)
              setOverlaps([])
              setOverlapsMore(0)
              const request = ++overlapsRequestRef.current
              // A failure leaves the list empty: the dialog still works, it just cannot name the overlaps.
              api.get<{ overlaps?: UploadOverlap[]; more?: number }>(`/uploads/${id}/overlaps`)
                .then((response) => {
                  if (request !== overlapsRequestRef.current) return
                  setOverlaps(response?.data?.overlaps ?? [])
                  setOverlapsMore(response?.data?.more ?? 0)
                })
                .catch(() => {})
            }}
            disabled={deleting}
          >
            <Trash2 className="w-4 h-4" /> Delete this upload
          </Button>
        )}
        {deleteError && <p className="text-danger text-xs mt-2">{deleteError}</p>}
        {!model.remapping && remapError && <p className="text-danger text-xs mt-2">{remapError}</p>}
      </div>
    </>
  )
}
