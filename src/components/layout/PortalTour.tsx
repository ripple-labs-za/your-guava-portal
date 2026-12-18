import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { X } from '@/components/ui/glyphs'

const stops = [
  {
    title: 'Bring in your sales',
    text: 'Check for missing dates in Data Health, then upload a CSV or XLSX from your till.',
    art: 'studio/sales', item: 'iced-coffee', action: 'Open Data Health', path: '/data-health',
  },
  {
    title: 'Start with the prep list',
    text: 'Choose a day to see expected sales. Filter by food or drinks for each station.',
    art: 'studio/espresso', item: 'morning', action: 'Open Today', path: '/today',
  },
  {
    title: 'Plan the next shift',
    text: 'Set prep quantities or draft a stock order. Your plan stays in this browser.',
    art: 'studio/prep', item: 'studio/order', action: 'Open Planning', path: '/planning',
  },
  {
    title: 'Find a pairing to try',
    text: 'See which items share a receipt. Try a popular pairing as a counter special.',
    art: 'morning', item: 'croissant', action: 'Open Combos', path: '/performance?view=combos',
  },
] as const

/**
 * The account menu's tour. Any route change closes it, and it stays closed on coming back,
 * and focus goes to the account button first so the dialog hands focus back there when it closes.
 */
export function usePortalTour(visit: (path: string) => void) {
  const { pathname } = useLocation()
  const [openOn, setOpenOn] = useState<string | null>(null)
  // Leaving the page closes the tour for good: Back then Forward to the same page must not reopen it.
  if (openOn !== null && openOn !== pathname) setOpenOn(null)
  const returnTo = useRef<HTMLButtonElement>(null)
  const start = () => {
    returnTo.current?.focus({ preventScroll: true })
    setOpenOn(pathname)
  }
  const dialog = openOn === pathname && (
    <PortalTour onDismiss={() => setOpenOn(null)} onVisit={path => { setOpenOn(null); visit(path) }} />
  )
  return { returnTo, start, dialog }
}

export function PortalTour({ onDismiss, onVisit }: {
  onDismiss: () => void
  onVisit: (path: string) => void
}) {
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const step = stops[index]
  const last = index === stops.length - 1

  useLayoutEffect(() => {
    const panel = dialog.current!
    const overflow = document.body.style.overflow
    panel.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      panel.close()
      document.body.style.overflow = overflow
    }
  }, [])

  return createPortal(
    <dialog ref={dialog} className="portal-tour" aria-label="Guava tour"
      onCancel={event => { event.preventDefault(); onDismiss() }}>
      <div className="tour-top">
        <span>Guava tour</span>
        <button type="button" aria-label="Close tour" onClick={onDismiss}><X className="size-5" /></button>
      </div>
      <div className="tour-scene" aria-hidden="true" data-step={index} key={step.title}>
        <img className="tour-prop" src={`/art/${step.art}.webp`} width="200" height="200" alt="" />
        <img className="tour-item" src={`/art/${step.item}.webp`} width="110" height="110" alt="" />
      </div>
      <div className="tour-markers" aria-hidden="true">
        {stops.map((stop, i) => <span key={stop.path} data-current={index === i} />)}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="tour-count">{index + 1} of {stops.length}</p>
        <h2>{step.title}</h2>
        <p className="tour-body">{step.text}</p>
      </div>
      <button className="tour-visit" type="button" onClick={() => onVisit(step.path)}>
        {step.action} <span aria-hidden="true">→</span>
      </button>
      <div className="tour-actions">
        <button type="button" onClick={() => index ? setIndex(index - 1) : onDismiss()}>{index ? 'Back' : 'Skip tour'}</button>
        <button type="button" onClick={() => last ? onDismiss() : setIndex(index + 1)}>{last ? 'Done' : 'Next'}</button>
      </div>
    </dialog>, document.body,
  )
}
