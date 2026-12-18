import { Lightbulb, Wrench } from '@/components/ui/glyphs'
import { cn } from '@/lib/utils'
import type { ImprovementType, ImprovementArea, ImprovementPriority, ImprovementStatus } from '@/types'

// ── Config (kept in sync with the backend Improvement model enums) ─────────────

export const PAGE_SIZE = 50

// Single source of truth for areas. Declared as an exhaustive Record so adding a
// new ImprovementArea without a label is a compile error. Options derive from it.
export const AREA_LABELS: Record<ImprovementArea, string> = {
  dashboard: 'Today / Dashboard',
  planning: 'Planning / Forecasts',
  analytics: 'Performance',
  history: 'History',
  ask_guava: 'Ask Guava',
  data_uploads: 'Data & Uploads',
  menu_items: 'Menu Items',
  integrations: 'Integrations',
  team: 'Team',
  settings: 'Settings',
  billing: 'Billing',
  other: 'Other / General',
}
export const AREA_OPTIONS = (Object.keys(AREA_LABELS) as ImprovementArea[]).map((value) => ({
  value,
  label: AREA_LABELS[value],
}))

export const PRIORITY_OPTIONS: ImprovementPriority[] = ['low', 'medium', 'high']
// Clear low→high ramp: muted → amber → red (no collision with the status badges).
export const PRIORITY_BADGE: Record<ImprovementPriority, 'secondary' | 'warning' | 'destructive'> = {
  low: 'secondary',
  medium: 'warning',
  high: 'destructive',
}

export const STATUS_OPTIONS: ImprovementStatus[] = ['open', 'planned', 'in_progress', 'done', 'declined']
export const STATUS_LABELS: Record<ImprovementStatus, string> = {
  open: 'Open',
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
  declined: 'Declined',
}
export const STATUS_BADGE: Record<ImprovementStatus, 'warning' | 'outline' | 'default' | 'success' | 'secondary'> = {
  open: 'warning',
  planned: 'outline',
  in_progress: 'default',
  done: 'success',
  declined: 'secondary',
}

export const FILTERS: { value: 'all' | ImprovementStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'planned', label: 'Planned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
  { value: 'declined', label: 'Declined' },
]

export const TEXTAREA_CLASS =
  'flex w-full rounded-lg border border-rule bg-sheet px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green resize-y'
export const SELECT_CLASS =
  'flex h-9 w-full rounded-lg border border-rule bg-sheet px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green'

export function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ── Type chip ──────────────────────────────────────────────────────────────────

export function TypeChip({ type }: { type: ImprovementType }) {
  const isFix = type === 'fix'
  const Icon = isFix ? Wrench : Lightbulb
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        isFix ? 'bg-guava-red/15 text-guava-red-text' : 'bg-guava-green/15 text-guava-green'
      )}
    >
      <Icon className="h-3 w-3" />
      {isFix ? 'Fix' : 'Improvement'}
    </span>
  )
}
