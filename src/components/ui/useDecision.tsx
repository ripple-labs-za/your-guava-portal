import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { DialogArt, type Illustration } from '@/components/ui/DialogArt'

type Decision = {
  art: Illustration
  title: string
  message: string
  cancel: string
  accept: string
  destructive?: boolean
}

function DecisionPanel({ prompt, finish }: { prompt: Decision; finish: (value: boolean) => void }) {
  const title = useId()
  const details = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const panel = ref.current!
    const prior = document.activeElement
    const overflow = document.body.style.overflow
    if (panel.showModal) panel.showModal()
    else panel.open = true
    document.body.style.overflow = 'hidden'
    panel.querySelector('button')?.focus()
    return () => {
      panel.close?.()
      document.body.style.overflow = overflow
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <dialog
      ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={title} aria-describedby={details}
      className="dialog-panel m-auto w-[calc(100vw-2rem)] max-w-[26rem] border border-border bg-surface p-5 text-text shadow-2xl backdrop:bg-dim backdrop:backdrop-blur-sm sm:p-6"
      onCancel={event => { event.preventDefault(); finish(false) }}
      onKeyDown={event => {
        // The mapping wizard underneath also listens for Escape on window.
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          finish(false)
        }
      }}
    >
      <h2 id={title} className="dialog-title"><DialogArt name={prompt.art} />{prompt.title}</h2>
      <p id={details} className="mt-3 text-sm leading-relaxed text-muted">{prompt.message}</p>
      <div className="dialog-actions mt-6 flex justify-end gap-2 max-[380px]:flex-col">
        <Button type="button" variant="secondary" onClick={() => finish(false)}>{prompt.cancel}</Button>
        <Button type="button" variant={prompt.destructive ? 'destructive' : 'default'} onClick={() => finish(true)}>
          {prompt.accept}
        </Button>
      </div>
    </dialog>,
    document.body
  )
}

// A decision belongs to one screen and one record. Leaving is always a decline.
export function useDecision(scope?: string) {
  const [prompt, setPrompt] = useState<(Decision & { scope?: string }) | null>(null)
  const pending = useRef<((answer: boolean) => void) | null>(null)
  const active = useRef<{ scope?: string } | null>(null)
  useLayoutEffect(() => {
    active.current = { scope }
    return () => {
      active.current = null
      pending.current?.(false)
      pending.current = null
    }
  }, [scope])
  const ask = useCallback((choice: Decision) => new Promise<boolean>(resolve => {
    if (pending.current || !active.current || active.current.scope !== scope) return resolve(false)
    pending.current = resolve
    setPrompt({ ...choice, scope })
  }), [scope])
  const finish = (answer: boolean) => {
    pending.current?.(answer)
    pending.current = null
    setPrompt(null)
  }
  const askPartial = (failed?: number, total?: number) => ask({
    art: 'receipt', title: 'Import valid rows only?',
    message: `${failed ?? 'Many'} of ${total ?? 'the'} rows could not be imported. You can review rejected rows after import.`,
    cancel: 'Review columns', accept: 'Import valid rows',
  })
  return { ask, askPartial, panel: prompt && prompt.scope === scope ? <DecisionPanel prompt={prompt} finish={finish} /> : null }
}
