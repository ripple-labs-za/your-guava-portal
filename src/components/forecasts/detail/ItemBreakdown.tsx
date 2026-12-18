import { useMediaQuery } from '@/hooks/useMediaQuery'
import { ProductArt } from '@/components/ui/ProductArt'
import { OCCASIONAL_SELLER_MAX_QTY } from '@/lib/forecastItems'
import { type useDayDetails } from '@/components/forecasts/detail/useDayDetails'
import { CONFIDENCE_LABEL, buildReviewRows } from '@/components/forecasts/detail/dayReview'

export function ItemBreakdown({ model }: { model: ReturnType<typeof useDayDetails> }) {
  const {
    isClosed, isPast, hasActuals, reviewRows, sortedItems, plannedItems, occasionalItems,
    showConfidence, showSuggested, coverage, itemsTruncated,
  } = model
  const compact = useMediaQuery('(max-width: 31rem)')
  const confidenceColumn = showConfidence && !compact
  return (
    <>
      {/* Item breakdown */}
      {!isClosed && <div>
        <p className="text-text text-xs font-semibold uppercase tracking-wider mb-3">
          Item breakdown
        </p>

        {isPast ? (
          // Review mode: Item · Predicted · Actual · Δ%
          <div className="overflow-x-auto" role="region" aria-label="Predicted versus actual by item, scrollable" tabIndex={0}>
            <table className="forecast-receipt w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="text-muted text-xs uppercase tracking-wider text-left font-medium pb-2">Item</th>
                  <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">Predicted</th>
                  <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">Actual</th>
                  <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">Δ %</th>
                </tr>
              </thead>
              <tbody>
                {(hasActuals ? reviewRows : buildReviewRows(sortedItems, false)).map((item) => {
                  const pct = item.pct
                  const pctColor =
                    item.missedUnits > 0
                      ? 'text-guava-red-text'
                      : pct == null
                      ? 'text-muted'
                      : Math.abs(pct) <= 5
                      ? 'text-guava-green'
                      : Math.abs(pct) <= 15
                      ? 'text-guava-yellow'
                      : 'text-guava-red-text'
                  return (
                    <tr key={item.itemName} className="border-b border-border last:border-0">
                      <th scope="row" className="text-text text-sm font-medium text-left pr-1 py-2 max-w-40">
                        <span className="flex items-center gap-2">
                          <ProductArt name={item.itemName} size={30} />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{item.itemName}</span>
                        </span>
                      </th>
                      <td className="text-text text-sm tabular-nums font-semibold text-right py-2">{item.predictedQty}</td>
                      <td className="text-muted text-xs text-right py-2">
                        {item.actual != null ? item.actual : '---'}
                      </td>
                      <td className={`text-xs text-right py-2 ${pctColor}`}>
                        {item.missedUnits > 0
                          ? `+${item.missedUnits} units`
                          : pct != null
                          ? `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%`
                          : '---'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          // Plan mode: Item · Predicted · Suggested stock (+ confidence)
          <div className="space-y-4">
            <div className="overflow-x-auto" role="region" aria-label="Predicted quantity and suggested stock by item, scrollable" tabIndex={0}>
              <table className="forecast-receipt w-full text-xs">
                <caption className="sr-only">
                  Predicted demand and suggested stock for each item you plan to sell
                </caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="text-muted text-xs uppercase tracking-wider text-left font-medium pb-2">Item</th>
                    <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">{compact ? 'Demand' : 'Predicted demand'}</th>
                    {showSuggested && (
                      <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">{compact ? 'Stock' : 'Suggested stock'}</th>
                    )}
                    {confidenceColumn && (
                      <th scope="col" className="text-muted text-xs uppercase tracking-wider text-right font-medium pb-2">Confidence</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {plannedItems.length === 0 && (
                    <tr>
                      <td colSpan={2 + (showSuggested ? 1 : 0) + (confidenceColumn ? 1 : 0)} className="text-muted text-xs py-3">
                        Every line on this day sells under {OCCASIONAL_SELLER_MAX_QTY} a day. Keep a few of each
                        on hand rather than ordering to a number.
                      </td>
                    </tr>
                  )}
                  {plannedItems.map((item) => (
                    <tr key={item.itemName} className="border-b border-border last:border-0">
                      <th scope="row" className="text-text text-sm font-medium text-left pr-1 py-2 max-w-40">
                        <span className="flex items-center gap-2">
                          <ProductArt name={item.itemName} size={30} />
                          <span className="min-w-0 [overflow-wrap:anywhere]">
                            {item.itemName}
                            {compact && item.confidence && (
                              <span className={`block text-xs font-normal ${item.confidence === 'low' ? 'text-guava-yellow' : 'text-muted'}`}>
                                {CONFIDENCE_LABEL[item.confidence] ?? item.confidence} confidence
                              </span>
                            )}
                          </span>
                        </span>
                      </th>
                      <td className="text-text text-sm tabular-nums font-semibold text-right py-2">{item.predictedQty}</td>
                      {showSuggested && <td className="text-muted text-xs text-right py-2">{item.suggestedStock ?? '—'}</td>}
                      {confidenceColumn && (
                        <td
                          className={`text-xs text-right py-2 ${
                            item.confidence === 'low' ? 'text-guava-yellow' : 'text-muted'
                          }`}
                        >
                          {item.confidence ? CONFIDENCE_LABEL[item.confidence] ?? item.confidence : '—'}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {occasionalItems.length > 0 && (
              <div>
                <div className="flex items-baseline gap-2 mb-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Occasional sellers
                  </h4>
                  <span className="text-xs text-muted">
                    under {OCCASIONAL_SELLER_MAX_QTY} a day — keep a few on hand rather than ordering to a number
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {occasionalItems.map((item) => (
                    <span
                      key={item.itemName}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted"
                    >
                      <span className="max-w-45 [overflow-wrap:anywhere]">{item.itemName}</span>
                      <span className="tabular-nums text-muted">
                        {item.predictedQty > 0 ? `~${item.predictedQty}` : 'rare'}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {itemsTruncated && coverage && (
              <p className="text-xs text-muted">
                Showing the {coverage.storedItemCount} largest of {coverage.itemCount} forecast lines.
                Predicted revenue covers all {coverage.itemCount}.
              </p>
            )}
          </div>
        )}
      </div>}
    </>
  )
}
