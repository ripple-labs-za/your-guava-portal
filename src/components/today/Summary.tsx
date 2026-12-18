

export function formatDate(date: Date) {
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}

export function getDayLabel(date: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(date)
  target.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
  if (diff === 0) return 'TODAY'
  if (diff === 1) return 'TMRW'
  return date.toLocaleDateString('en-ZA', { weekday: 'short' }).toUpperCase()
}


interface Metric { label: string; value: string; sub?: string }
export function ForecastSummary({ metrics, showArt }: { metrics: Metric[]; showArt: boolean }) {
  const [revenue, day, top, total] = metrics
  return (
    <section className="daily-summary">
      <div className="relative z-1">
        <p className="text-sm font-medium">{revenue.label}</p>
        <p className="daily-amount">{revenue.value}</p>
        {revenue.sub && <p className="mt-1 text-[13px] text-muted">
          {revenue.sub.startsWith("This week's average:") ? <>
            <span className="max-sm:sr-only">{revenue.sub}</span>
            <span className="sm:hidden" aria-hidden="true">{revenue.sub.replace("This week's average:", "Avg")}</span>
          </> : revenue.sub}</p>}
        <div className="flex items-baseline gap-1 text-sm mt-3">
          <span className="sr-only">{total.label}</span>
          <span className="text-muted">{showArt && 'About'}</span>
          <span className="font-semibold">{total.value}</span>{total.value !== '-' && ' items'}
          <span className="sr-only">{total.sub}</span>
        </div>
        <span className="sr-only">{top.label}</span>
        <span className="sr-only">{top.value}</span>
        <span className="sr-only">{top.sub}</span>
      </div>
      {showArt && <img src="/art/morning.webp" fetchPriority="high" alt="" width="840" height="660" />}
      <span className="sr-only">{day.label}</span>
      <span className="daily-date">{day.value}</span>
    </section>
  )
}
