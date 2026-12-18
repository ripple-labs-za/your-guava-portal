import { analyticsCustomersFrom } from '@/lib/analyticsCustomers'
import { type AnalyticsFailure } from '@/lib/analyticsErrors'
import { queriedWindowFrom, type RangeMeta, type QueriedWindow } from '@/lib/analyticsWindow'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { CreditCard, Banknote, Wallet } from '@/components/ui/glyphs'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import type { CustomerInsights } from '@/types'
import { formatZAR, numberValue, DONUT_SIZE, type PeriodId, windowQuery, analyticsFailure, TabError } from '@/components/performance/report'
import { KpiCard } from '@/components/performance/KpiCard'

const DONUT_COLORS = ['var(--color-guava-green)', 'var(--color-chart)', 'var(--color-info)']

export function CustomersTab({ period, onWindow }: { period: PeriodId; onWindow: (window: QueriedWindow | null) => void }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [data, setData] = useState<CustomerInsights | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AnalyticsFailure | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api
      .get<{ insights: CustomerInsights; data?: CustomerInsights; meta?: RangeMeta }>(`/analytics/customers?${windowQuery(period)}`, { signal: controller.signal })
      .then(({ data: res }) => {
        if (controller.signal.aborted) return
        onWindow(queriedWindowFrom(res.meta))
        setData(res.insights ?? res.data ?? null)
      })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(analyticsFailure(err, 'Failed to load customer insights')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [period, reloadKey, onWindow])

  if (error) return <TabError error={error} onRetry={() => setReloadKey((key) => key + 1)} />

  // The backend answers an unmeasured range with a full object of zeros, so
  // "R0 average transaction, 0% tipping" read as a measurement of a period that
  // was never measured.
  const hasCustomerData = Boolean(
    data &&
      (data.avgTransactionValue > 0 ||
        data.avgItemsPerTransaction > 0 ||
        data.tippingRate > 0 ||
        data.avgTip > 0 ||
        data.cashVsCardRatio ||
        (data.refunds?.count ?? 0) > 0)
  )
  const paymentSplit = data?.cashVsCardRatio ?? null
  const { noSales, otherShare, refundCaption, shares: donutData, donutLabel, coverageNote, emptyPaymentMessage } = analyticsCustomersFrom(data)

  if (!loading && !hasCustomerData) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <img className="analytics-empty" src="/art/studio/payment.webp" width="534" height="534" alt="" />
        <p className="text-text text-sm font-medium">No customer data for this period</p>
        <p className="text-muted text-sm mt-1 max-w-sm">
          Nothing has been imported for the selected range, so there is nothing to average.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/data-health">Upload sales data</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Customer orders</h2>
      <div className="metric-strip">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="px-4 py-4">
                <Skeleton className="h-3 w-20 mb-3" />
                <Skeleton className="h-7 w-28" />
              </CardContent>
            </Card>
          ))
        ) : data ? (
          <>
            <KpiCard
              label="Avg Transaction"
              value={noSales ? '—' : formatZAR(data.avgTransactionValue, 2)}
              sub={refundCaption}
            />
            <KpiCard
              label="Avg Items/Transaction"
              value={noSales ? '—' : data.avgItemsPerTransaction.toFixed(1)}
            />
            <KpiCard
              label="Tipping Rate"
              value={noSales ? '—' : `${data.tippingRate.toFixed(1)}%`}
            />
            <KpiCard
              label="Avg Tip"
              value={noSales ? '—' : formatZAR(data.avgTip, 2)}
            />
          </>
        ) : null}
      </div>

      {/* Cash vs Card Donut */}
      {!loading && data && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Payment Method Split</CardTitle>
          </CardHeader>
          <CardContent>
            {/* cashVsCardRatio is null whenever the import carried no payment
                type. Defaulting it to zero drew an empty donut beside a
                confident "Card: 0.0% / Cash: 0.0%" — a split the product had
                never counted, next to the fee decision it would inform. */}
            {!paymentSplit ? (
              <p className="text-muted text-sm text-center py-10">
                {emptyPaymentMessage}
              </p>
            ) : (
              <div className="payments">
                <div
                  className={paymentSplit.card === 100 || paymentSplit.cash === 100 ? 'sr-only' : 'payment-wheel'}
                  style={paymentSplit.card === 100 || paymentSplit.cash === 100 ? undefined : { height: DONUT_SIZE, width: DONUT_SIZE }}
                  role="img"
                  aria-label={donutLabel}
                >
                  <img src="/art/studio/payment.webp" width="534" height="534" alt="" />
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={{ width: DONUT_SIZE, height: DONUT_SIZE }}
                  >
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={donutData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {donutData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={DONUT_COLORS[index]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-text)' }}
                        formatter={(value: unknown) => [`${numberValue(value).toFixed(1)}%`, '']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="payment-list">
                  {data.paymentMethodCoverage?.known != null && (
                    <p className="text-muted text-sm">
                      {data.paymentMethodCoverage.known.toLocaleString('en-ZA')} payments with a recorded method
                    </p>
                  )}
                  {(paymentSplit.card === 100 || paymentSplit.cash === 100) && (
                    <p className="text-lg font-semibold">All recorded payments were {paymentSplit.card === 100 ? 'by card' : 'in cash'}.</p>
                  )}
                  <div className="payment-share">
                    <CreditCard className="w-4 h-4 text-guava-green" />
                    <span className="text-text">Card: {paymentSplit.card.toFixed(1)}%</span>
                  </div>
                  <div className="payment-share">
                    <Banknote className="w-4 h-4 text-guava-red-text" />
                    <span className="text-text">Cash: {paymentSplit.cash.toFixed(1)}%</span>
                  </div>
                  {(otherShare ?? 0) > 0 && (
                    <div className="payment-share">
                      <Wallet className="w-4 h-4 text-text" />
                      <span className="text-text">Other: {(otherShare ?? 0).toFixed(1)}%</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            {coverageNote && <p className="text-muted text-xs mt-3">{coverageNote}</p>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
