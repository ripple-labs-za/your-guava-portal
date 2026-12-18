import { useState } from 'react'
import { ProductArt } from '@/components/ui/ProductArt'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, Plus, Save, Search } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { SalesItemCategory } from '@/types'
import { CATEGORIES, ConflictNotice, StatusPill, formatZar } from '@/components/menu-items/menuItemDisplay'
import { ReviewItemCard } from '@/components/menu-items/ReviewItemCard'
import { REVIEW_PAGE_SIZE } from '@/components/menu-items/menuItemsApi'
import { type useImportReview } from '@/pages/menu/useImportReview'

export function MenuEditor({ model }: { model: ReturnType<typeof useImportReview> }) {
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({})
  const {
    tab, setTab, dirtyIds, items, reviewItems, loading, loadError, savingId, savingAll, keepingAll,
    hiddenItems, hiddenMeta, hiddenPage, setHiddenPage, hiddenLoading, hiddenError, creating,
    aiReviewId, query, setQuery, setMenuPage, menuCount, loadingMoreReview, mapTargets,
    setMapTargets, conflicts, newItem, setNewItem, canSpendCredits, draftFor, editDraft,
    loadMoreReview, targetOptions, menuTotal, menuPages, currentMenuPage, menuRowStart,
    menuRowEnd, reviewTotal, needsReviewTotal, isFirstImport, hiddenCount, keepAllNew,
    createItem, saveItem, takeServerValue, resolveItem, approveSuggestion, runAiReview,
  } = model
  return (
    <>
      {loading ? (
        <div role="status" className="loading-feedback text-sm text-muted py-8">Loading menu items...</div>
      ) : tab === 'review' ? (
        <div className="space-y-3">
          {isFirstImport && (
            <div role="region" aria-label="First import" className="rounded-lg border border-guava-green/30 bg-guava-green/10 px-4 py-3">
              <p className="text-sm font-medium text-text">You have {needsReviewTotal} new items from your first import. There is no menu to match them to yet, so keep them all as new menu items?</p>
              <p className="mt-1 text-xs text-text/80">You can still rename, merge or ignore any of them afterwards.</p>
              <Button className="mt-3" size="sm" onClick={keepAllNew} disabled={keepingAll || needsReviewTotal > 2000}>
                {keepingAll ? `Keeping ${needsReviewTotal} items…` : `Keep all ${needsReviewTotal} as new items`}
              </Button>
              {needsReviewTotal > 2000 && <p className="mt-2 text-sm text-text/80">Too many items to keep in one step. Keep them from the list below instead.</p>}
            </div>
          )}
          {/* A failed load is not an empty list: saying "nothing to review" under the failure banner told the owner
              their items were clean when they had not been read at all (UAT-14-S22). */}
          {loadError && reviewItems.length === 0 ? (
            <div className="rounded-lg border border-border bg-sheet px-4 py-8 text-center text-sm text-muted">
              The review list is not shown because it could not be loaded.
            </div>
          ) : reviewItems.length === 0 ? (
            <div className="rounded-lg border border-border bg-sheet px-4 py-8 text-center text-sm text-muted">
              {menuCount === 0 && hiddenCount === 0 ? (
                <>
                  <p>Your menu fills from the items in your sales imports.</p>
                  <Link to="/data-health" className="mt-3 inline-flex min-h-6 items-center text-guava-green underline underline-offset-2">
                    Upload sales data
                  </Link>
                </>
              ) : 'No menu item issues to review.'}
            </div>
          ) : (
            reviewItems.map((item) => isFirstImport && needsReviewTotal <= 2000 ? (
              <div key={item._id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-border p-3 text-sm">
                <span className="flex items-center gap-2 font-medium text-text"><ProductArt name={item.name} size={32} />{item.name}</span>
                <span className="text-muted">Sold {item.totalSold ?? 0} · POS average {formatZar(item.avgPrice)}</span>
                <Button variant="outline" size="sm" aria-label={`Keep as new item: ${item.name}`}
                  onClick={() => resolveItem(item, 'confirm')} disabled={savingId === item._id}>
                  Keep as new
                </Button>
                <Button variant="outline" size="sm" aria-label={`Ignore the POS item ${item.name}`}
                  onClick={() => resolveItem(item, 'ignore')} disabled={savingId === item._id}>
                  Ignore
                </Button>
              </div>
            ) : (
              <ReviewItemCard
                key={item._id}
                item={item}
                draft={draftFor(item)}
                conflict={conflicts[item._id]}
                saving={savingId === item._id}
                aiReviewing={aiReviewId === item._id}
                canSpendCredits={canSpendCredits}
                mapTarget={mapTargets[item._id] ?? item.candidates?.[0]?.item?._id ?? ''}
                targetOptions={targetOptions}
                onEdit={(patch) => editDraft(item, patch)}
                onResolve={(action, priceOverride) => resolveItem(item, action, priceOverride)}
                onTakeServer={() => takeServerValue(item._id)}
                onAiReview={() => runAiReview(item)}
                onApprove={() => approveSuggestion(item)}
                onMapTarget={(id) => setMapTargets((current) => ({ ...current, [item._id]: id }))}
              />
            ))
          )}
          {reviewItems.length < reviewTotal && (
            <div className="flex flex-col items-center gap-2 pt-2 sm:flex-row sm:justify-between">
              <p className="text-xs text-muted">
                Showing {reviewItems.length.toLocaleString('en-ZA')} of {reviewTotal.toLocaleString('en-ZA')} items that need attention
              </p>
              <Button variant="outline" size="sm" onClick={loadMoreReview} disabled={loadingMoreReview}>
                {loadingMoreReview ? 'Loading…' : `Show ${Math.min(REVIEW_PAGE_SIZE, reviewTotal - reviewItems.length)} more`}
              </Button>
            </div>
          )}
        </div>
      ) : tab === 'hidden' ? (
        <div className="space-y-3">
          {hiddenLoading ? <p className="text-sm text-muted">Loading hidden items...</p>
            : hiddenError ? <p role="alert" className="text-sm text-guava-red-text">{hiddenError}</p>
              : hiddenItems.length === 0 ? <div className="py-6">
                <p className="font-medium">No hidden items.</p>
                <p className="my-3 text-sm text-muted">Items you hide while reviewing import names will appear here.</p>
                <Button variant="outline" onClick={() => setTab('review')}>Review imports</Button>
              </div>
                : hiddenItems.map((item) => (
                  <div key={item._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm">
                    <span className="flex items-center gap-2 font-medium text-text"><ProductArt name={item.name} size={32} />{item.name}</span>
                    <StatusPill item={item} />
                    <span className="text-muted">Sold {item.totalSold ?? 0}</span>
                  </div>
                ))}
          {(hiddenMeta?.pages ?? 1) > 1 && <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="sm" disabled={hiddenLoading || hiddenPage <= 1} onClick={() => setHiddenPage((page) => page - 1)}>Previous hidden page</Button>
            <span className="text-xs text-muted">Page {hiddenPage} of {hiddenMeta?.pages}</span>
            <Button variant="outline" size="sm" disabled={hiddenLoading || hiddenPage >= (hiddenMeta?.pages ?? 1)} onClick={() => setHiddenPage((page) => page + 1)}>Next hidden page</Button>
          </div>}
        </div>
      ) : (
        <div className="space-y-4">
          <details className="rounded-2xl bg-sheet px-4">
            <summary className="cursor-pointer py-3 text-sm font-semibold text-guava-green">Add menu item</summary>
          <form onSubmit={createItem} className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-sheet p-4 md:grid-cols-[1fr_170px_150px_130px_auto] md:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="new-item-name">Item name</Label>
              <Input id="new-item-name" value={newItem.name} onChange={(event) => setNewItem((current) => ({ ...current, name: event.target.value }))} placeholder="Flat White" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-item-category">Category</Label>
              <select id="new-item-category" className="h-10 w-full rounded-lg border border-border bg-surface px-2 text-sm text-text" value={newItem.category} onChange={(event) => setNewItem((current) => ({ ...current, category: event.target.value as SalesItemCategory }))}>
                {CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-item-price">Menu price</Label>
              <Input id="new-item-price" type="number" min={0} step="0.01" value={newItem.expectedPrice} onChange={(event) => setNewItem((current) => ({ ...current, expectedPrice: event.target.value }))} placeholder="0.00" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-item-threshold">Alert +/- %</Label>
              <Input id="new-item-threshold" type="number" min={0} step="1" value={newItem.priceTolerancePct} onChange={(event) => setNewItem((current) => ({ ...current, priceTolerancePct: event.target.value }))} placeholder="10" />
            </div>
            <Button type="submit" disabled={creating || !newItem.name.trim()}>
              <Plus className="w-3.5 h-3.5" />
              {creating ? 'Adding…' : 'Add'}
            </Button>
          </form>
          </details>

          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-muted" />
            <Input
              aria-label="Search menu items"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search menu items"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Showing {menuRowStart.toLocaleString('en-ZA')}-{menuRowEnd.toLocaleString('en-ZA')} of {menuTotal.toLocaleString('en-ZA')} menu items
            </p>
            {menuPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Previous menu page"
                  onClick={() => setMenuPage(Math.max(1, currentMenuPage - 1))}
                  disabled={currentMenuPage <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Next menu page"
                  onClick={() => setMenuPage(Math.min(menuPages, currentMenuPage + 1))}
                  disabled={currentMenuPage >= menuPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="price-book">
            <table className="menu-editor w-full text-sm">
              <caption className="sr-only">Menu items with their category, menu price, price alert threshold and POS aliases</caption>
              <thead className="bg-sheet text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Menu price</th>
                  <th className="px-3 py-2">POS average</th>
                  <th className="px-3 py-2">Alert +/- %</th>
                  <th className="px-3 py-2">POS aliases</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const draft = draftFor(item)
                  const conflict = conflicts[item._id]
                  const open = Boolean(openRows[item._id] || conflict)
                  return (
                    <tr key={item._id} data-edited={dirtyIds.includes(item._id)} data-open={open} className="border-t border-border">
                      <td className="px-3 py-3">
                        <div className="flex gap-2 items-center font-medium text-text"><ProductArt name={item.name} category={item.category} size={46} />{item.name}</div>
                        <div className="mt-1"><StatusPill item={item} /></div>
                        <button
                          type="button"
                          className="price-toggle"
                          aria-expanded={open}
                          aria-describedby={`price-label-${item._id}`}
                          aria-label={`${open ? 'Close' : 'Edit'} ${item.name}`}
                          disabled={Boolean(conflict)}
                          onClick={() => setOpenRows((rows) => ({ ...rows, [item._id]: !rows[item._id] }))}
                        >
                          <span id={`price-label-${item._id}`}>{draft.expectedPrice === '' ? 'Set price' : formatZar(Number(draft.expectedPrice))}</span>
                          <ChevronRight aria-hidden="true" className="size-4" />
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <select aria-label={`Category for ${item.name}`} className="rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-text" value={draft.category} onChange={(event) => editDraft(item, { category: event.target.value as SalesItemCategory })}>
                          {CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <Input aria-label={`Menu price for ${item.name}`} className="w-28" type="number" min={0} step="0.01" value={draft.expectedPrice} onChange={(event) => editDraft(item, { expectedPrice: event.target.value })} />
                        {conflict && (
                          <ConflictNotice itemName={item.name} onTakeServer={() => takeServerValue(item._id)} />
                        )}
                      </td>
                      <td className="px-3 py-3 text-muted">{formatZar(item.avgPrice)}</td>
                      <td className="px-3 py-3">
                        <Input aria-label={`Price alert threshold for ${item.name}`} className="w-24" type="number" min={0} step="1" value={draft.priceTolerancePct} onChange={(event) => editDraft(item, { priceTolerancePct: event.target.value })} />
                      </td>
                      <td className="px-3 py-3">
                        <Input aria-label={`POS aliases for ${item.name}`} value={draft.aliases} onChange={(event) => editDraft(item, { aliases: event.target.value })} placeholder="POS name, another POS name" />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button aria-label={`Save ${item.name}`} size="sm" variant={dirtyIds.includes(item._id) ? 'success' : 'outline'} onClick={() => saveItem(item)} disabled={savingId === item._id || savingAll}>
                          <Save className="w-3.5 h-3.5" />
                          Save
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
