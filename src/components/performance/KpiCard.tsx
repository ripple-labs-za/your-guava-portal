import { Card, CardContent } from '@/components/ui/card'

export function KpiCard({
  label,
  value,
  sub,
}: {
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="px-4 py-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted text-sm font-medium mb-1">{label}</p>
            <p className="text-text text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
            {sub && <p className="text-muted text-xs mt-1">{sub}</p>}
          </div>

        </div>
      </CardContent>
    </Card>
  )
}
