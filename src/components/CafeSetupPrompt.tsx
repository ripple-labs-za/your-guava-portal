import { Link } from 'react-router'

export function CafeSetupPrompt({ locationSet, hoursSet }: { locationSet: boolean; hoursSet: boolean }) {
  if (locationSet && hoursSet) return null
  return (
    <section aria-label="Cafe setup" className="mb-6 rounded-[20px] bg-surface p-5">
      <h2 className="text-text text-base font-semibold">Finish setting up your cafe</h2>
      <p className="sr-only">Set your location and trading hours so forecasts reflect where and when you trade.</p>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        {!locationSet && <Link className="text-brand font-medium" to="/settings?section=general&edit=hours">Set cafe location</Link>}
        {!hoursSet && <Link className="text-brand font-medium" to="/settings?section=general&edit=hours">Set trading hours</Link>}
      </div>
    </section>
  )
}
