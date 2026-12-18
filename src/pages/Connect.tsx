import { Link } from 'react-router'
import { reviewMessage } from '@/lib/uploads'
import { useAuth } from '@/hooks/useAuth'
import { ColumnMappingWizard } from '@/components/upload/ColumnMappingWizard'
import { UploadHistoryCard } from '@/components/upload/UploadHistoryCard'
import { SavedMappingCard } from '@/components/upload/SavedMappingCard'
import type { ColumnMapping, ItemsMode } from '@/types/upload'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import { MAPPING_CREDITS, savedMappingNotice, mappingAssistNotice } from '@/lib/uploadMessages'
import { uploadFailureMessage, ProcessingOverlay } from '@/components/upload/uploadProgress'
import { DataStatusCard } from '@/components/upload/DataStatusCard'
import { useSalesImport } from '@/pages/sales/useSalesImport'
import { ImportProgress } from '@/pages/sales/ImportProgress'

export default function Connect() {
  const model = useSalesImport()
  const { user } = useAuth()
  const {
    isOwner, dataStatus, tradingHours, dataStatusLoading, dataStatusError, historyRefreshKey,
    setHistoryRefreshKey, uploadState, setUploadState, uploadPhase, setUploadPhase, progress,
    setProgress, setErrorMsg, stageResponse, setStageResponse, stageErrorMsg, setStageErrorMsg,
    fileInputRef, discardInFlightRef, phaseTimerRef, wizardOpen, clearPhaseTimer, confirmUpload,
    finishConfirmation, fetchDataStatus, cancelUpload, onFileChange, openFilePicker,
  } = model

  const firstImport = dataStatus?.totalTransactions === 0 && uploadState !== 'success'
  return (
    <AppLayout title="Data Health">
      {model.decision.panel}
      <div className="space-y-6">
        {/* Hidden file input (shared between Data Status card CTA and Upload card) */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={onFileChange}
        />

        <div className="import-pair">
          <Card className="import-box">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle>{firstImport ? 'Import your first sales' : 'Upload Sales Data'}</CardTitle>
              </div>
              {uploadState === 'idle' && !wizardOpen && (
                <>
                  {firstImport && model.timezone && (
                    <div className="text-sm text-muted">
                      Sales use {model.timezone}. {isOwner && (
                        <Link className="font-medium text-brand" to="/settings?section=general&edit=cafe&from=first-import">
                          Change before importing
                        </Link>
                      )}
                    </div>
                  )}
                  <CardDescription>Standard and manual matching are free.</CardDescription>
                  {(isOwner || user?.permissions?.canSpendCredits) && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                      <input type="checkbox" className="size-5 shrink-0 accent-guava-green"
                        checked={model.allowMapping} onChange={(e) => model.setAllowMapping(e.target.checked)} />
                      Use AI if needed for this file ({MAPPING_CREDITS} credits)
                    </label>
                  )}
                </>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <ImportProgress model={model} />
            </CardContent>
          </Card>
          {firstImport ? (
            <Card>
              <CardHeader><CardTitle>Export from your till</CardTitle></CardHeader>
              <CardContent className="space-y-5 text-sm">
                <div>
                  <h3 className="font-semibold">Yoco</h3>
                  <p className="mt-1 leading-relaxed text-muted">Open Sales → Sales history. Choose your dates, then tap the download icon at the top right and select CSV.</p>
                </div>
                <div>
                  <h3 className="font-semibold">Other tills</h3>
                  <p className="mt-1 leading-relaxed text-muted">Export itemised sales with a date, items and total for each receipt. Include the time and receipt ID if available.</p>
                </div>
                <p className="border-t border-border pt-4">Start with the last three weeks. Split larger exports by month.</p>
              </CardContent>
            </Card>
          ) : (
            <DataStatusCard
              status={dataStatus}
              tradingHours={tradingHours}
              loading={dataStatusLoading}
              error={dataStatusError}
              uploadDisabled={wizardOpen}
              onRetry={() => fetchDataStatus()}
              onUploadClick={openFilePicker}
            />
          )}
        </div>

        <UploadHistoryCard refreshKey={historyRefreshKey} canRemove={isOwner} />
        <SavedMappingCard refreshKey={historyRefreshKey} canClear={isOwner} />
      </div>

      {stageResponse && (
        <ColumnMappingWizard
          // Identity per staged upload. Without it a second staged file
          // rendered the new headers over the first file's retained mapping.
          key={stageResponse.uploadId}
          open
          headers={stageResponse.headers}
          preview={stageResponse.preview}
          initialMapping={stageResponse.columnMapping}
          initialItemsMode={stageResponse.itemsMode}
          errorMessage={stageErrorMsg}
          assistiveNotice={
            [savedMappingNotice(stageResponse.savedMapping), mappingAssistNotice(stageResponse)].filter(Boolean).join(' ') || null
          }
          onCancel={async () => {
            if (discardInFlightRef.current) return
            const proceed = await model.decision.ask(isOwner ? {
              art: 'receipt', title: 'Discard this file?', cancel: 'Keep mapping',
              message: 'This removes the staged copy without importing it. You can upload the file again.',
              accept: 'Discard file', destructive: true,
            } : {
              art: 'receipt', title: 'Finish mapping later?', cancel: 'Keep mapping',
              message: 'This file will stay in Upload History. Only the owner can remove it.',
              accept: 'Finish later',
            })
            if (!proceed) return
            setStageErrorMsg(null)
            discardInFlightRef.current = true
            try {
              if (isOwner) await api.delete(`/uploads/${stageResponse.uploadId}`, { params: { stagedOnly: true } })
              setStageResponse(null)
              setHistoryRefreshKey((key) => key + 1)
            } catch (error) {
              setStageErrorMsg(readApiError(error).message || 'Could not discard this file. Try again.')
            } finally {
              discardInFlightRef.current = false
            }
          }}
          onConfirm={async (mapping: ColumnMapping, itemsMode: ItemsMode) => {
            if (discardInFlightRef.current) return
            try {
              setUploadState('uploading')
              setUploadPhase('importing')
              setProgress(55)
              setStageErrorMsg(null)
              clearPhaseTimer()
              phaseTimerRef.current = window.setTimeout(() => {
                setUploadPhase('validating')
                setProgress(75)
              }, 600)
              const confirmed = await confirmUpload(
                stageResponse.uploadId,
                mapping,
                itemsMode
              )
              clearPhaseTimer()
              setUploadPhase('forecasting')
              setProgress(95)
              finishConfirmation(confirmed)
              setStageResponse(null)
              setStageErrorMsg(null)
            } catch (err: unknown) {
              clearPhaseTimer()
              if ((err as { uploadStillRunning?: boolean })?.uploadStillRunning) {
                setStageResponse(null)
                setUploadState('still_running')
                setHistoryRefreshKey((key) => key + 1)
                return
              }
              const review = reviewMessage(err)
              if (review) {
                setStageErrorMsg(review)
                setUploadState('idle')
                return
              }
              const msg = uploadFailureMessage(err)
              setErrorMsg(msg)
              setStageErrorMsg(msg)
              setUploadState('error')
            }
          }}
        />
      )}
      {uploadState === 'uploading' && (
        <ProcessingOverlay
          phase={uploadPhase}
          progress={progress}
          // Cancelling is only honest before the commit POST is in flight;
          // after that the server may already be writing rows.
          onCancel={uploadPhase === 'uploading' ? cancelUpload : undefined}
        />
      )}
    </AppLayout>
  )
}
