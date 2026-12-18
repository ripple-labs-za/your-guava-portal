import { cn } from '@/lib/utils'

export function HistoryStatPanel({
  label,
  value,
  detail,
  score,
  tone = 'neutral',
}: {
  label: string
  value: string
  detail?: string
  score?: number | null
  tone?: 'neutral' | 'good' | 'bad'
}) {
  if (detail) {
    const scored = score != null && Number.isFinite(score)
    return (
      <div className="match-summary" data-scored={scored}>
        {scored && (
          <div className="match-dial">
            <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" strokeWidth="7">
              <circle cx="50" cy="50" r="45" stroke="var(--color-surface-2)" />
              <circle cx="50" cy="50" r="45" stroke="currentColor" transform="rotate(-90 50 50)"
                pathLength="100" strokeLinecap={score > 0 ? 'round' : 'butt'}
                strokeDasharray={Math.min(100, Math.max(0, score)) + ' 100'} />
            </svg>
            <strong>{value}</strong>
          </div>
        )}
        <div>
          <h2>{label}</h2>
          <p>{detail}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-xs font-medium uppercase tracking-wide text-muted">{label}</h2>
      <p
        className={cn(
          'mt-2 text-2xl font-semibold text-text',
          tone === 'good' && 'text-guava-green',
          tone === 'bad' && 'text-guava-red-text'
        )}
      >
        {value}
      </p>
    </div>
  )
}
