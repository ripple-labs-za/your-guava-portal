import { useSyncExternalStore } from 'react'

function subscribe(update: () => void) {
  window.addEventListener('guava:appearance-changed', update)
  return () => window.removeEventListener('guava:appearance-changed', update)
}

export function Appearance() {
  const value = useSyncExternalStore(subscribe, () => document.documentElement.dataset.appearance || 'dark')
  return (
    <fieldset className="p-3">
      <legend className="text-sm font-medium px-1">Appearance</legend>
      <div className="flex rounded-xl bg-surface-2 p-1">
        {['Dark', 'Light', 'System'].map(label => (
          <button key={label} data-theme-option={label.toLowerCase()} type="button" aria-pressed={value === label.toLowerCase()}
            className="min-h-10 flex-1 text-sm rounded-xl text-muted aria-pressed:bg-action aria-pressed:text-on-action"
            onClick={() => window.dispatchEvent(new CustomEvent('guava:appearance', { detail: label.toLowerCase() }))}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
