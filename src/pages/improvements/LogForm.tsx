import { useState, useEffect } from 'react'
import { Lightbulb, Wrench, Plus } from '@/components/ui/glyphs'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { API_ERROR_COPY, describeApiError, readApiError, waitSeconds } from '@/lib/apiErrors'
import { readImprovementDraft, writeImprovementDraft, type ImprovementDraftScope } from '@/lib/improvementDraft'
import type { ImprovementType, ImprovementArea, ImprovementPriority } from '@/types'
import { AREA_OPTIONS, PRIORITY_OPTIONS, TEXTAREA_CLASS, SELECT_CLASS } from '@/pages/improvements/ticketLabels'

// ── Log form ─────────────────────────────────────────────────────────────────

export interface LogFormValues {
  type: ImprovementType
  title: string
  area: ImprovementArea
  priority: ImprovementPriority
  description: string
  desiredOutcome: string
}

export interface LogFormProps {
  onSubmit: (values: LogFormValues) => Promise<void>
  onCancel: () => void
  draftScope: ImprovementDraftScope | null
}

export function LogForm({ onSubmit, onCancel, draftScope }: LogFormProps) {
  const [draft] = useState(() => readImprovementDraft(draftScope))
  const [type, setType] = useState<ImprovementType>(draft?.type ?? 'improvement')
  const [title, setTitle] = useState(draft?.title ?? '')
  const [area, setArea] = useState<ImprovementArea>(draft?.area ?? 'other')
  const [priority, setPriority] = useState<ImprovementPriority>(draft?.priority ?? 'medium')
  const [description, setDescription] = useState(draft?.description ?? '')
  const [desiredOutcome, setDesiredOutcome] = useState(draft?.desiredOutcome ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    writeImprovementDraft(draftScope, { type, title, area, priority, description, desiredOutcome })
  }, [draftScope?.userId, draftScope?.orgId, draftScope?.cafeId, type, title, area, priority, description, desiredOutcome])

  const canSubmit = title.trim().length > 0 && description.trim().length > 0 && !submitting

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({ type, title: title.trim(), area, priority, description: description.trim(), desiredOutcome: desiredOutcome.trim() })
    } catch (err: unknown) {
      // POST /improvements sits behind a write rate limiter and has server-side
      // field validation. "Please try again" is wrong advice for the first and
      // useless for the second.
      // The limiter's own 429 carries a code and a Retry-After: say how long to wait, as Data Health does (UAT-14-S24).
      const info = readApiError(err)
      const wait = waitSeconds(info)
      if (wait && info.code && API_ERROR_COPY[info.code]) {
        setError(`${describeApiError(info).body} Try again in ${wait} seconds.`)
        return
      }
      const serverMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(serverMessage || 'Could not save. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="mb-6 border-guava-red/20">
      <CardContent className="pt-5 pb-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type toggle */}
          <div role="group" aria-labelledby="imp-type-label">
            <Label id="imp-type-label" className="text-xs text-muted">
              What are you logging?
            </Label>
            <div className="mt-1.5 inline-flex rounded-lg border border-border bg-sheet p-0.5">
              {(['improvement', 'fix'] as ImprovementType[]).map((value) => {
                const active = type === value
                const Icon = value === 'fix' ? Wrench : Lightbulb
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setType(value)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      active ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {value === 'fix' ? 'Something to fix' : 'An improvement'}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="imp-title" className="text-xs text-muted">
              Title *
            </Label>
            <Input
              id="imp-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'fix' ? 'e.g. Forecast chart cuts off on mobile' : 'e.g. Add a weekly email summary'}
              maxLength={140}
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="imp-desc" className="text-xs text-muted">
              {type === 'fix' ? "What's wrong? *" : "What's the idea? *"}
            </Label>
            <textarea
              id="imp-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                type === 'fix'
                  ? 'Describe the problem and, if you can, the steps to see it happen.'
                  : 'Describe the improvement and why it would help.'
              }
              rows={3}
              maxLength={4000}
              className={TEXTAREA_CLASS}
            />
          </div>

          <details>
            <summary className="cursor-pointer py-3 text-sm text-muted">Area and priority (optional)</summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="imp-area" className="text-xs text-muted">
                  Area of the app
                </Label>
                <select
                  id="imp-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value as ImprovementArea)}
                  className={SELECT_CLASS}
                >
                  {AREA_OPTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="imp-priority" className="text-xs text-muted">
                  Priority
                </Label>
                <select
                  id="imp-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ImprovementPriority)}
                  className={SELECT_CLASS}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

          </details>

          <div>
            <Label htmlFor="imp-outcome" className="text-xs text-muted">
              What would "done" look like? <span className="text-muted">(optional)</span>
            </Label>
            <textarea
              id="imp-outcome"
              value={desiredOutcome}
              onChange={(e) => setDesiredOutcome(e.target.value)}
              placeholder="The outcome you'd expect once this is fixed or built."
              rows={2}
              maxLength={2000}
              className={TEXTAREA_CLASS}
            />
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" variant="success" size="sm" disabled={!canSubmit}>
              <Plus className="h-4 w-4" />
              {submitting ? 'Logging...' : 'Log it'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
