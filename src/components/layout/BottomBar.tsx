import type { Ref } from 'react'
import { Link, useLocation } from 'react-router'
import { LayoutDashboard, CalendarDays, BarChart3, Upload, More } from '@/components/ui/glyphs'
import { useMediaQuery } from '@/hooks/useMediaQuery'

const tabs = [
  { name: 'Today', path: '/today', alias: '/dashboard', Icon: LayoutDashboard },
  { name: 'Planning', path: '/planning', alias: '/forecasts', Icon: CalendarDays },
  { name: 'Performance', path: '/performance', alias: '/analytics', Icon: BarChart3 },
  { name: 'Sales', path: '/data-health', alias: '/connect', Icon: Upload },
]

interface Props {
  buttonRef: Ref<HTMLButtonElement>
  controls: string
  open: boolean
  onOpen: () => void
}

export function BottomBar({ buttonRef, controls, open, onOpen }: Props) {
  const { pathname } = useLocation()
  const desktop = useMediaQuery('(min-width: 80rem)', true)
  if (desktop) return null
  const selected = tabs.find(({ path, alias }) => pathname === path || pathname === alias ||
    pathname.startsWith(path + '/') || (path === '/data-health' && pathname.startsWith('/uploads/')) ||
    (path === '/planning' && pathname === '/factors'))
  return (
    <nav className="bottom-bar xl:hidden" aria-label="Daily tasks">
      {tabs.map(tab => (
        <Link key={tab.path} to={tab.path} aria-current={selected === tab ? 'page' : undefined}>
          <tab.Icon />{tab.name}
        </Link>
      ))}
      <button ref={buttonRef} type="button" onClick={onOpen} aria-label="Open navigation"
        aria-expanded={open} aria-controls={controls} className={!selected ? 'text-brand' : undefined}>
        <More />More
      </button>
    </nav>
  )
}
