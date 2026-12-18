import type { ReactNode } from 'react'
import guava from '@/assets/guava-icon.png'

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl items-center justify-center gap-20 px-5 py-10">
      <div className="hidden min-w-0 flex-1 lg:block">
        <img width="840" height="660" className="w-full max-w-sm" src="/art/morning.webp" alt="" />
        <p className="ml-6 mt-8 max-w-xs text-4xl font-semibold tracking-tight">Know what to prep before you open.</p>
      </div>
      <main className="w-full max-w-md sm:rounded-3xl sm:bg-surface sm:p-10">
        <div className="mb-9 flex items-center gap-2 text-xl font-semibold tracking-tight">
          <img src={guava} alt="Your Guava" className="size-9" /><span aria-hidden="true">Your Guava</span>
        </div>
        {children}
      </main>
    </div>
  )
}
