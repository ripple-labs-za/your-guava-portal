import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import type { SalesItem, SalesItemCategory } from '@/types'
import { type ItemDraft } from '@/components/menu-items/menuItemDisplay'
import { buildDraft, draftsEqual, mergeServerDrafts, type DraftMap } from '@/components/menu-items/menuItemDrafts'
import { fetchItemsByIds, fetchLinkTargets, fetchMenuPage, fetchReviewPages, fetchHiddenPage, type ItemsListMeta, type ItemsPage, type ReconciliationMeta } from '@/components/menu-items/menuItemsApi'
import { type Tab, type Notice, SEARCH_DEBOUNCE_MS, menuKey, apiError } from '@/pages/menu/menuApi'

export function useMenuItems() {
  const { user } = useAuth()
  const [chosenTab, setTab] = useState<Tab | null>(null)
  const tab = chosenTab ?? 'review'
  const [items, setItems] = useState<SalesItem[]>([])
  const [reviewItems, setReviewItems] = useState<SalesItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savingAll, setSavingAll] = useState(false)
  const [keepingAll, setKeepingAll] = useState(false)
  const [hiddenItems, setHiddenItems] = useState<SalesItem[]>([])
  const [hiddenMeta, setHiddenMeta] = useState<ItemsListMeta | null>(null)
  const [hiddenPage, setHiddenPage] = useState(1)
  const [hiddenLoading, setHiddenLoading] = useState(false)
  const [hiddenError, setHiddenError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [aiReviewId, setAiReviewId] = useState<string | null>(null)
  const aiReviewKeysRef = useRef(new Map<string, string>())
  const [notice, setNotice] = useState<Notice>(null)
  const [query, setQuery] = useState('')
  const [searchTerm, setSearchTerm] = useState('') // the debounced `query` the server searches
  const [menuPage, setMenuPage] = useState(1)
  const [menuMeta, setMenuMeta] = useState<ItemsListMeta | null>(null)
  const [menuCount, setMenuCount] = useState<number | null>(null) // the whole menu, whatever is searched
  const [reviewMeta, setReviewMeta] = useState<ReconciliationMeta | null>(null)
  const [reviewPage, setReviewPage] = useState(1)
  const [loadingMoreReview, setLoadingMoreReview] = useState(false)
  const [linkTargets, setLinkTargets] = useState<SalesItem[]>([])
  const [mapTargets, setMapTargets] = useState<Record<string, string>>({})
  // Every Menu Prices row seen on any page, so Save all reaches an edit made on another page.
  const knownItemsRef = useRef(new Map<string, SalesItem>())
  const menuRequestRef = useRef(0)
  const refreshRef = useRef(0)
  const lastMenuKeyRef = useRef<string | null>(null)

  // `drafts` is what the user sees and edits. `baseline` is the server value
  // each draft was derived from, and it is what makes a row's dirtiness
  // knowable: a row is unsaved exactly when its draft differs from its
  // baseline. Refs mirror both so a refetch can merge synchronously without
  // reading stale closure state.
  const [drafts, setDrafts] = useState<DraftMap>({})
  const [baseline, setBaseline] = useState<DraftMap>({})
  // Rows the user is still editing whose stored value moved underneath them.
  const [conflicts, setConflicts] = useState<DraftMap>({})
  const draftsRef = useRef<DraftMap>({})
  const baselineRef = useRef<DraftMap>({})
  const conflictsRef = useRef<DraftMap>({})

  const [newItem, setNewItem] = useState({ name: '', category: 'coffee' as SalesItemCategory, expectedPrice: '', priceTolerancePct: '10' })
  const canSpendCredits = user?.role === 'owner' || Boolean(user?.permissions?.canSpendCredits)

  const showNotice = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message })
    setTimeout(() => setNotice(null), 3500)
  }

  const applyDrafts = (next: DraftMap) => {
    draftsRef.current = next
    setDrafts(next)
  }
  const applyBaseline = (next: DraftMap) => {
    baselineRef.current = next
    setBaseline(next)
  }
  const applyConflicts = (next: DraftMap) => {
    conflictsRef.current = next
    setConflicts(next)
  }

  const draftFor = (item: SalesItem): ItemDraft => drafts[item._id] ?? buildDraft(item)
  const unsavedIds = () => Object.keys(draftsRef.current)
    .filter((id) => baselineRef.current[id] && !draftsEqual(draftsRef.current[id], baselineRef.current[id]))

  const editDraft = (item: SalesItem, patch: Partial<ItemDraft>) => {
    const current = draftsRef.current[item._id] ?? buildDraft(item)
    applyDrafts({ ...draftsRef.current, [item._id]: { ...current, ...patch } })
  }

  // Marks one row as agreeing with the server again, so the next refetch is
  // free to take the server's value for it.
  const settleRow = (id: string, settled: ItemDraft) => {
    applyBaseline({ ...baselineRef.current, [id]: settled })
    if (id in conflictsRef.current) {
      const next = { ...conflictsRef.current }
      delete next[id]
      applyConflicts(next)
    }
  }

  const mergeServerItems = (serverItems: SalesItem[]) => {
    const next = mergeServerDrafts(
      { drafts: draftsRef.current, baseline: baselineRef.current, conflicts: conflictsRef.current }, serverItems
    )
    applyDrafts(next.drafts)
    applyBaseline(next.baseline)
    applyConflicts(next.conflicts)
  }

  const showMenuPage = (data: ItemsPage, q: string) => {
    data.items.forEach((item) => knownItemsRef.current.set(item._id, item))
    setItems(data.items)
    setMenuMeta(data.meta)
    if (!q) setMenuCount(data.meta?.total ?? data.items.length)
  }

  const refresh = async ({ background = false }: { background?: boolean } = {}) => {
    // A post-mutation refetch must not blank the table into a spinner: the
    // remount scrolled the list back to the top and hid the fact that other
    // rows had reverted.
    if (!background) setLoading(true)
    setLoadError(false)
    // A newer refresh supersedes this one entirely; a newer page or search request supersedes only its menu rows.
    const refreshId = ++refreshRef.current
    const menuRequest = ++menuRequestRef.current
    lastMenuKeyRef.current = menuKey(menuPage, searchTerm)
    const reviewPages = Math.max(1, reviewPage)
    try {
      const [menuRes, review, targets] = await Promise.all([
        fetchMenuPage(menuPage, searchTerm),
        fetchReviewPages(reviewPages),
        fetchLinkTargets(),
      ])
      if (refreshId !== refreshRef.current) return
      const menuCurrent = menuRequest === menuRequestRef.current
      if (menuCurrent) showMenuPage(menuRes.data, searchTerm)
      setReviewItems(review.items)
      setReviewMeta(review.meta)
      setReviewPage(reviewPages)
      setLinkTargets(targets)
      // Seed from both lists. Building only from the active-menu list dropped
      // every Fix-Imports draft, because a needs-review item is not in it.
      const batch = [...review.items, ...(menuCurrent ? menuRes.data.items : [])]
      // An edit made on a page the owner has since left is re-read too, so a stored value that moved under it is still
      // flagged before Save all writes over it.
      const inBatch = new Set(batch.map((item) => item._id))
      const offscreen = await fetchItemsByIds(unsavedIds().filter((id) => !inBatch.has(id)))
      if (refreshId !== refreshRef.current) return
      offscreen.forEach((item) => { if (knownItemsRef.current.has(item._id)) knownItemsRef.current.set(item._id, item) })
      mergeServerItems([...batch, ...offscreen])
      // Choose once. A refresh, search or final resolution must never move the owner.
      const settled = menuRes.data.items.length > 0 && review.items.length === 0 && !review.meta?.total
      setTab((current) => current ?? (settled ? 'menu' : 'review'))
    } catch (err) {
      setLoadError(true)
      showNotice('error', apiError(err, 'Could not load menu items.'))
    } finally {
      if (!background) setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    if (tab !== 'hidden') return
    let current = true
    setHiddenLoading(true)
    setHiddenError(null)
    fetchHiddenPage(hiddenPage).then(({ data }) => {
      if (!current) return
      setHiddenItems(data.items)
      setHiddenMeta(data.meta)
    }).catch((err) => {
      if (current) setHiddenError(apiError(err, 'Could not load hidden items.'))
    }).finally(() => { if (current) setHiddenLoading(false) })
    return () => { current = false }
  }, [tab, hiddenPage])

  // The search box asks the server once the owner stops typing, from the first page.
  useEffect(() => {
    const next = query.trim()
    if (next === searchTerm) return
    const timer = setTimeout(() => { setSearchTerm(next); setMenuPage(1) }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query, searchTerm])

  // A page or search change loads just that page of the menu; a slower earlier answer never replaces a newer one. The
  // page refresh() just fetched is not fetched again (on mount, and under StrictMode's second effect run).
  useEffect(() => {
    const key = menuKey(menuPage, searchTerm)
    if (key === lastMenuKeyRef.current) return
    lastMenuKeyRef.current = key
    const request = ++menuRequestRef.current
    fetchMenuPage(menuPage, searchTerm)
      .then(({ data }) => {
        if (request !== menuRequestRef.current) return
        showMenuPage(data, searchTerm)
        mergeServerItems(data.items)
      })
      .catch((err) => showNotice('error', apiError(err, 'Could not load this page of menu items.')))
  }, [menuPage, searchTerm])

  return {
    tab, setTab, items, reviewItems, setReviewItems, loading, loadError, savingId, setSavingId,
    savingAll, setSavingAll, keepingAll, setKeepingAll, hiddenItems, hiddenMeta, hiddenPage,
    setHiddenPage, hiddenLoading, hiddenError, creating, setCreating, aiReviewId, setAiReviewId,
    aiReviewKeysRef, notice, query, setQuery, menuPage, setMenuPage, menuMeta, menuCount,
    reviewMeta, setReviewMeta, reviewPage, setReviewPage, loadingMoreReview,
    setLoadingMoreReview, linkTargets, mapTargets, setMapTargets, knownItemsRef, drafts,
    baseline, conflicts, setConflicts, draftsRef, baselineRef, newItem, setNewItem,
    canSpendCredits, showNotice, applyDrafts, applyBaseline, draftFor, editDraft, settleRow,
    mergeServerItems, refresh,
  } as const
}
