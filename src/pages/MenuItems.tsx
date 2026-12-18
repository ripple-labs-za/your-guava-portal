import { AlertCircle, CheckCircle, Coffee, Save, Tags } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useImportReview } from '@/pages/menu/useImportReview'
import { MenuEditor } from '@/pages/menu/MenuEditor'

export default function MenuItems() {
  const model = useImportReview()
  const {
    tab, setTab, loadError, savingAll, notice, menuCount, reviewMeta, refresh, hiddenCount,
    dirtyIds, conflictCount, saveAllDrafts, discardAllDrafts, headerValue,
  } = model

  return (
    <AppLayout title="Menu Items">
      <div className="space-y-5">
        {notice && (
          <div role={notice.type === 'success' ? 'status' : 'alert'} className={cn(
            'flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm',
            notice.type === 'success'
              ? 'border-guava-green/20 bg-guava-green/10 text-guava-green'
              : 'border-danger/30 bg-danger/10 text-danger'
          )}>
            {notice.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {notice.message}
          </div>
        )}

        {loadError && (
          <div className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p className="text-sm text-danger">Menu items could not be loaded. Counts below are unavailable.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => refresh()}>Try again</Button>
          </div>
        )}

        {dirtyIds.length > 0 && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-guava-yellow">
              {dirtyIds.length} unsaved change{dirtyIds.length === 1 ? '' : 's'} on this page.
              {conflictCount > 0 && ` ${conflictCount} of them changed elsewhere since you started.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={discardAllDrafts} disabled={savingAll}>
                Discard changes
              </Button>
              <Button type="button" size="sm" onClick={saveAllDrafts} disabled={savingAll}>
                <Save className="w-3.5 h-3.5" />
                {savingAll ? 'Saving…' : `Save all changes (${dirtyIds.length})`}
              </Button>
            </div>
          </div>
        )}

        <div className="usage-summary rounded-2xl bg-surface py-5">
          <div>
            <p className="text-muted text-sm">Menu items</p>
            <p className="text-text text-2xl font-semibold mt-2">{headerValue(menuCount)}</p>
          </div>
          <div>
            <p className="text-muted text-sm">Need a match</p>
            <p className="text-text text-2xl font-semibold mt-2">{headerValue(reviewMeta?.needsReview)}</p>
          </div>
          <div>
            <p className="text-muted text-sm">Price differences</p>
            <p className="text-text text-2xl font-semibold mt-2">{headerValue(reviewMeta?.priceMismatches)}</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="sr-only lg:not-sr-only">
                <CardTitle>Menu Items</CardTitle>
                <CardDescription>POS names, menu prices, and aliases.</CardDescription>
              </div>
              <div className="menu-tabs flex flex-wrap gap-2">
                <Button aria-pressed={tab === 'review'} variant={tab === 'review' ? 'success' : 'outline'} size="sm" onClick={() => setTab('review')}>
                  <Coffee className="w-3.5 h-3.5" />
                  Fix Imports
                </Button>
                <Button aria-pressed={tab === 'menu'} variant={tab === 'menu' ? 'success' : 'outline'} size="sm" onClick={() => setTab('menu')}>
                  <Tags className="w-3.5 h-3.5" />
                  Menu Prices
                </Button>
                <Button aria-pressed={tab === 'hidden'} variant={tab === 'hidden' ? 'success' : 'outline'} size="sm" onClick={() => setTab('hidden')}>
                  Hidden ({hiddenCount})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <MenuEditor model={model} />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
