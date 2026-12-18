import type { ComponentType } from 'react'
import { WORKFORCE_ENABLED } from '@/lib/features'
import {
  LayoutDashboard,
  Upload,
  Sparkles,
  Settings,
  BarChart3,
  Coffee,
  SlidersHorizontal,
  History,
  Lightbulb,
  UserCircle,
  CalendarDays,
  CalendarOff,
} from '@/components/ui/glyphs'

export interface NavItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  activePaths?: { path: string; exact?: boolean }[]
  exact?: boolean
}

export interface NavSection {
  label: string
  items: NavItem[]
}

export const navSections: NavSection[] = [
  {
    label: 'Operate',
    items: [
      { label: 'Today', to: '/today', icon: LayoutDashboard, exact: true, activePaths: [{ path: '/dashboard', exact: true }] },
      { label: 'Planning', to: '/planning', icon: CalendarDays, exact: true, activePaths: [{ path: '/forecasts', exact: true }] },
      { label: 'Factors', to: '/planning/factors', icon: SlidersHorizontal, activePaths: [{ path: '/factors', exact: true }] },
    ],
  },
  {
    label: 'Learn',
    items: [
      { label: 'Performance', to: '/performance', icon: BarChart3, exact: true, activePaths: [{ path: '/analytics', exact: true }] },
      { label: 'History', to: '/history', icon: History, exact: true },
      { label: 'Ask Guava', to: '/ask-guava', icon: Sparkles, exact: true, activePaths: [{ path: '/insights', exact: true }] },
    ],
  },
  {
    label: 'Data',
    items: [
      {
        label: 'Data Health',
        to: '/data-health',
        icon: Upload,
        exact: true,
        activePaths: [{ path: '/connect', exact: true }, { path: '/uploads' }],
      },
      { label: 'Menu Items', to: '/data-health/menu-items', icon: Coffee, exact: true, activePaths: [{ path: '/menu-items', exact: true }] },
    ],
  },
  {
    label: 'Setup',
    items: [
      { label: 'Improvements', to: '/improvements', icon: Lightbulb, exact: true },
      { label: 'Settings', to: '/settings', icon: Settings, exact: true, activePaths: [{ path: '/account', exact: true }] },
    ],
  },
  ...(WORKFORCE_ENABLED
    ? [{
        label: 'Workforce',
        items: [
          { label: 'Staff', to: '/staff', icon: UserCircle, exact: true },
          { label: 'Roster', to: '/roster', icon: CalendarDays, exact: true },
          { label: 'Leave', to: '/leave', icon: CalendarOff, exact: true },
        ],
      }]
    : []),
]
