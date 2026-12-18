import { type ComponentType } from 'react'
import { Sparkles } from '@/components/ui/glyphs'
import { Skeleton } from '@/components/ui/skeleton'
import { type Insight } from '@/components/insights/chatModel'

export function InsightCard({ insight, index }: { insight: Insight; index: number }) {
  return (
    <div
      className="border-b border-border last:border-0 py-4"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center">
          <Sparkles className="h-4 w-4 text-guava-green" />
        </div>
        <p className="min-w-0 text-text text-sm leading-relaxed">{insight.text}</p>
      </div>
    </div>
  )
}

export function InsightSkeleton() {
  return (
    <div className="py-4 border-b border-border last:border-0 flex gap-3">
      <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-16 rounded-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  )
}

export function Stat({ icon: Icon, label, value }: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: string | number
}) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <Icon className="w-3.5 h-3.5 text-muted" />
      <span className="text-muted">{label}</span>
      <span className="text-text font-semibold tabular-nums">{value}</span>
    </div>
  )
}
