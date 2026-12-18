import api from '@/lib/api'
import { publishGuavaCredits, type GuavaCreditSnapshot } from '@/lib/creditEvents'
import { secureRandomId } from '@/lib/idempotency'
import type { SalesItem } from '@/types'
import { type ResolveAction } from '@/components/menu-items/ReviewItemCard'
import { PRE_CHARGE_REJECTION_STATUSES, apiError, responseStatus } from '@/pages/menu/menuApi'
import { useMenuPrices } from '@/pages/menu/useMenuPrices'

export function useImportReview() {
  const state = useMenuPrices()
  const {
    setReviewItems, loadError, setSavingId, setAiReviewId, aiReviewKeysRef, mapTargets, drafts,
    canSpendCredits, showNotice, settleRow, refresh,
  } = state
  const resolveItem = async (item: SalesItem, action: ResolveAction, priceOverride?: number) => {
    // An explicit blank choice means "none of these", so it must reach the
    // guard below. `||` folded it back into the AI's first candidate and linked
    // the POS item to the very suggestion the user had just rejected.
    const explicitTarget = mapTargets[item._id]
    const targetItemId = explicitTarget !== undefined ? explicitTarget : item.candidates?.[0]?.item?._id
    if (action === 'map_to' && !targetItemId) {
      showNotice('error', 'Choose a menu item to map to.')
      return
    }
    setSavingId(item._id)
    try {
      const draft = drafts[item._id]
      const expectedPriceValue = priceOverride == null
        ? draft?.expectedPrice ?? (item.expectedPrice == null ? '' : String(item.expectedPrice))
        : String(priceOverride)
      await api.post(`/items/${item._id}/resolve`, {
        action,
        targetItemId: action === 'map_to' ? targetItemId : undefined,
        category: draft?.category ?? item.category,
        expectedPrice: expectedPriceValue === '' ? undefined : Number(expectedPriceValue),
        aliases: draft?.aliases ? draft.aliases.split(',').map((alias) => alias.trim()).filter(Boolean) : item.aliases,
      })
      if (draft) settleRow(item._id, draft)
      showNotice('success', action === 'map_to' ? 'Item linked.' : action === 'ignore' ? 'Item ignored.' : 'Menu item updated.')
      refresh({ background: true })
    } catch (err) {
      showNotice('error', apiError(err, 'Could not update menu item.'))
    } finally {
      setSavingId(null)
    }
  }

  const approveSuggestion = async (item: SalesItem) => {
    const suggestion = item.aiSuggestion
    if (!suggestion) return
    if (suggestion.action === 'map_to' && !suggestion.targetItemId) {
      showNotice('error', 'This recommendation needs a menu item target before it can be approved.')
      return
    }
    setSavingId(item._id)
    try {
      await api.post(`/items/${item._id}/resolve`, {
        action: suggestion.action,
        targetItemId: suggestion.action === 'map_to' ? suggestion.targetItemId : undefined,
        category: suggestion.category ?? item.category,
        expectedPrice: suggestion.expectedPrice,
        aliases: suggestion.aliases,
        notes: suggestion.reason,
      })
      showNotice('success', 'Recommendation approved.')
      refresh({ background: true })
    } catch (err) {
      showNotice('error', apiError(err, 'Could not approve this recommendation.'))
    } finally {
      setSavingId(null)
    }
  }

  const runAiReview = async (item: SalesItem) => {
    if (!canSpendCredits) {
      showNotice('error', 'Your role does not have permission to spend Guava credits.')
      return
    }

    setAiReviewId(item._id)
    const idempotencyKey =
      aiReviewKeysRef.current.get(item._id) || `menu-review:${secureRandomId()}`
    aiReviewKeysRef.current.set(item._id, idempotencyKey)
    try {
      const { data } = await api.post<{
        items: SalesItem[]
        guavaCredits?: GuavaCreditSnapshot
        meta?: { paidAiUsed?: boolean; creditsCharged?: number }
      }>(
        '/items/reconciliation/suggestions',
        { itemIds: [item._id] },
        {
          headers: { 'Idempotency-Key': idempotencyKey },
          timeout: 90_000,
        }
      )
      const reviewed = data.items?.[0]
      if (reviewed) {
        setReviewItems((current) =>
          current.map((candidate) => candidate._id === reviewed._id ? reviewed : candidate)
        )
      }
      aiReviewKeysRef.current.delete(item._id)
      publishGuavaCredits(data.guavaCredits)
      if (data.meta?.paidAiUsed) {
        showNotice(
          'success',
          `AI review complete. ${data.meta.creditsCharged ?? 1} Guava credit used.`
        )
      } else {
        // A free smart check is a correct, zero-cost outcome. Showing it as a
        // red error taught owners to distrust a result that was fine.
        showNotice('success', 'AI review was unavailable. A free smart check is shown and no credits were charged.')
      }
    } catch (err) {
      // Only a definite pre-charge rejection lets us promise the balance is
      // untouched. A timeout aborts the client, not the server, so the credit
      // may well have been spent on work we never saw.
      const status = responseStatus(err)
      const chargeIsKnown = status != null && PRE_CHARGE_REJECTION_STATUSES.includes(status)
      showNotice('error', apiError(
        err,
        chargeIsKnown
          ? 'Could not run the AI review. No credits were charged.'
          : 'We lost contact before this AI review was confirmed. Check your Guava credit balance before retrying.'
      ))
    } finally {
      setAiReviewId(null)
    }
  }

  const headerValue = (value: number | null | undefined) => (loadError || value == null ? '—' : value.toLocaleString('en-ZA'))

  return { ...state, resolveItem, approveSuggestion, runAiReview, headerValue } as const
}
