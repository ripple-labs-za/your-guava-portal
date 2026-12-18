import { Upload } from '@/components/ui/glyphs'
import { ColumnMappingWizard } from '@/components/upload/ColumnMappingWizard'
import { UploadHistoryCard } from '@/components/upload/UploadHistoryCard'
import { SavedMappingCard } from '@/components/upload/SavedMappingCard'
import type { ColumnMapping, ItemsMode } from '@/types/upload'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import { savedMappingNotice, mappingAssistNotice } from '@/lib/uploadMessages'
import { uploadFailureMessage, ProcessingOverlay } from '@/components/upload/uploadProgress'
import { DataStatusCard } from '@/components/upload/DataStatusCard'
import { useSalesImport } from '@/pages/sales/useSalesImport'
import { ImportProgress } from '@/pages/sales/ImportProgress'

export default function Connect() {
  const model = useSalesImport()
  const {
    isOwner, dataStatus, tradingHours, dataStatusLoading, dataStatusError, historyRefreshKey,
    setHistoryRefreshKey, uploadState, setUploadState, uploadPhase, setUploadPhase, progress,
    setProgress, setErrorMsg, stageResponse, setStageResponse, stageErrorMsg, setStageErrorMsg,
    fileInputRef, discardInFlightRef, phaseTimerRef, wizardOpen, clearPhaseTimer, confirmUpload,
    finishConfirmation, fetchDataStatus, cancelUpload, onFileChange, openFilePicker,
  } = model

  return (
    <AppLayout title="Data Health">
      <div className="space-y-6">
        {/* Hidden file input (shared between Data Status card CTA and Upload card) */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={onFileChange}
        />

        {/* ── Data Status Card ──────────────────────────────────────────── */}
        <DataStatusCard
          status={dataStatus}
          tradingHours={tradingHours}
          loading={dataStatusLoading}
          error={dataStatusError}
          uploadDisabled={wizardOpen}
          onRetry={() => fetchDataStatus()}
          onUploadClick={openFilePicker}
        />

        {/* ── Upload Card ───────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-guava-red-text" />
              <CardTitle>Upload Sales Data</CardTitle>
            </div>
            <CardDescription>
              For unfamiliar formats,
              a new AI mapping uses 10 Guava Credits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ImportProgress model={model} />
          </CardContent>
        </Card>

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
            const proceed = window.confirm(
              isOwner
                ? 'Discard this file? It will not be imported, and the copy we staged is thrown away. You can upload the same file again at any time.'
                : 'Close mapping? This file will stay in Upload History so you can finish it later. Only the owner can remove it.'
            )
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
