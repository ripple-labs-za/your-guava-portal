import { useEffect, useMemo, type FormEvent } from 'react'
import api from '@/lib/api'
import type { SalesItem } from '@/types'
import { type ItemDraft } from '@/components/menu-items/menuItemDisplay'
import { draftPayload, draftsEqual } from '@/components/menu-items/menuItemDrafts'
import { MENU_PAGE_SIZE, fetchReviewPage } from '@/components/menu-items/menuItemsApi'
import { apiError } from '@/pages/menu/menuApi'
import { useMenuItems } from '@/pages/menu/useMenuItems'

export function useMenuPrices() {
  const state = useMenuItems()
  const {
    items, reviewItems, setReviewItems, loadError, setSavingId, setSavingAll, setKeepingAll,
    creating, setCreating, menuPage, menuMeta, reviewMeta, setReviewMeta, reviewPage,
    setReviewPage, setLoadingMoreReview, linkTargets, knownItemsRef, drafts, baseline,
    conflicts, setConflicts, draftsRef, baselineRef, newItem, setNewItem, showNotice,
    applyDrafts, applyBaseline, settleRow, mergeServerItems, refresh,
  } = state
  const loadMoreReview = async () => {
    setLoadingMoreReview(true)
    try {
      const { data } = await fetchReviewPage(reviewPage + 1)
      setReviewItems((current) => {
        const seen = new Set(current.map((item) => item._id))
        return [...current, ...data.items.filter((item) => !seen.has(item._id))]
      })
      mergeServerItems(data.items)
      setReviewPage(reviewPage + 1)
      setReviewMeta(data.meta)
    } catch (err) {
      showNotice('error', apiError(err, 'Could not load more items.'))
    } finally {
      setLoadingMoreReview(false)
    }
  }

  const matchedItems = useMemo(
    () => linkTargets.filter((item) => item.reviewStatus === 'matched' && item.isActive !== false),
    [linkTargets]
  )
  // Rendered once and reused by every review card. Building the list inside the
  // card map produced (review items x menu items) option nodes, which is 30k
  // nodes on a 300-item menu and re-created on every keystroke.
  const targetOptions = useMemo(
    () => matchedItems.map((target) => (
      <option key={target._id} value={target._id}>{target.name}</option>
    )),
    [matchedItems]
  )

  // `items` is already one page from the server; the numbers below describe where it sits.
  const menuTotal = menuMeta?.total ?? items.length
  const menuPages = menuMeta?.pages ?? 1
  const currentMenuPage = Math.min(menuPage, menuPages)
  const menuRowStart = menuTotal === 0 ? 0 : (currentMenuPage - 1) * MENU_PAGE_SIZE + 1
  const menuRowEnd = Math.min(currentMenuPage * MENU_PAGE_SIZE, menuTotal)
  const reviewTotal = reviewMeta?.total ?? reviewItems.length
  const counts = menuMeta?.counts
  const needsReviewTotal = reviewMeta?.needsReview ?? 0
  const isFirstImport = !loadError && Boolean(counts) && counts?.matched === 0 && needsReviewTotal > 0
  const hiddenCount = (counts?.ignored ?? 0) + (counts?.merged ?? 0)
  const keepAllNew = async () => {
    setKeepingAll(true)
    try {
      await api.post('/items/confirm-all-new', { expectedCount: needsReviewTotal })
      showNotice('success', `${needsReviewTotal} items kept as new menu items.`)
    } catch (err) {
      showNotice('error', apiError(err, 'Could not keep the items. Nothing was changed. Try again.'))
    } finally {
      setKeepingAll(false)
      await refresh({ background: true })
    }
  }

  const dirtyIds = useMemo(
    () => Object.keys(drafts).filter((id) => baseline[id] && !draftsEqual(drafts[id], baseline[id])),
    [drafts, baseline]
  )
  const conflictCount = dirtyIds.filter((id) => conflicts[id]).length

  useEffect(() => {
    if (dirtyIds.length === 0) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirtyIds.length])

  const createItem = async (event: FormEvent) => {
    event.preventDefault()
    if (creating) return
    if (!newItem.name.trim()) {
      showNotice('error', 'Give the menu item a name before adding it.')
      return
    }
    setCreating(true)
    try {
      await api.post('/items', {
        name: newItem.name.trim(),
        category: newItem.category,
        expectedPrice: newItem.expectedPrice === '' ? undefined : Number(newItem.expectedPrice),
        priceTolerancePct: newItem.priceTolerancePct === '' ? undefined : Number(newItem.priceTolerancePct),
      })
      setNewItem({ name: '', category: 'coffee', expectedPrice: '', priceTolerancePct: '10' })
      showNotice('success', 'Menu item added.')
      refresh({ background: true })
    } catch (err) {
      showNotice('error', apiError(err, 'Could not add menu item.'))
    } finally {
      setCreating(false)
    }
  }

  const putItem = async (item: SalesItem, draft: ItemDraft) => {
    await api.put(`/items/${item._id}`, {
      ...draftPayload(draft),
      reviewStatus: item.reviewStatus === 'needs_review' ? 'matched' : item.reviewStatus,
    })
    settleRow(item._id, draft)
  }

  const saveItem = async (item: SalesItem) => {
    const draft = drafts[item._id]
    if (!draft) return
    setSavingId(item._id)
    try {
      await putItem(item, draft)
      showNotice('success', 'Menu item saved.')
      refresh({ background: true })
    } catch (err) {
      showNotice('error', apiError(err, 'Could not save menu item.'))
    } finally {
      setSavingId(null)
    }
  }

  const saveAllDrafts = async () => {
    const pending = dirtyIds
      .map((id) => ({ item: knownItemsRef.current.get(id), draft: drafts[id] }))
      .filter((entry): entry is { item: SalesItem; draft: ItemDraft } => Boolean(entry.item && entry.draft))
    if (pending.length === 0) return

    setSavingAll(true)
    let saved = 0
    let failed = 0
    for (const { item, draft } of pending) {
      try {
        await putItem(item, draft)
        saved += 1
      } catch {
        failed += 1
      }
    }
    setSavingAll(false)
    showNotice(
      failed === 0 ? 'success' : 'error',
      failed === 0
        ? `Saved ${saved} menu item${saved === 1 ? '' : 's'}.`
        : `Saved ${saved} of ${pending.length}. ${failed} could not be saved and ${failed === 1 ? 'is' : 'are'} still unsaved.`
    )
    refresh({ background: true })
  }

  const discardAllDrafts = () => {
    const next = { ...draftsRef.current }
    const nextBaseline = { ...baselineRef.current }
    for (const id of dirtyIds) {
      // Discarding takes the newest stored value, which for a conflicted row is
      // the one written while the user was typing.
      const stored = conflicts[id] ?? baselineRef.current[id]
      if (!stored) continue
      next[id] = stored
      nextBaseline[id] = stored
    }
    applyDrafts(next)
    applyBaseline(nextBaseline)
    setConflicts({})
  }

  const takeServerValue = (id: string) => {
    const serverDraft = conflicts[id]
    if (!serverDraft) return
    applyDrafts({ ...draftsRef.current, [id]: serverDraft })
    settleRow(id, serverDraft)
  }

  return {
    ...state, loadMoreReview, targetOptions, menuTotal, menuPages, currentMenuPage,
    menuRowStart, menuRowEnd, reviewTotal, needsReviewTotal, isFirstImport, hiddenCount,
    keepAllNew, dirtyIds, conflictCount, createItem, saveItem, saveAllDrafts, discardAllDrafts,
    takeServerValue,
  } as const
}
