import { useState, useEffect, useRef, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ChevronDown, Store, Users, LogOut, X } from '@/components/ui/glyphs'
import { navSections, type NavSection, type NavItem } from './navigation'
import guavaIcon from '@/assets/guava-icon.png'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import api from '@/lib/api'
import { useMediaQuery } from '@/hooks/useMediaQuery'

// Tailwind's `xl` breakpoint: from here the drawer is a fixed, always-visible sidebar.
const DESKTOP_SIDEBAR_QUERY = '(min-width: 80rem)'

/** Lets the top bar's menu button point `aria-controls` at the drawer. */
export const SIDEBAR_ID = 'app-sidebar'

interface SidebarProps {
  isOpen?: boolean
  onClose?: () => void
  savedName?: string
  onCafeName?: (name: string) => void
}

interface CafeOption {
  _id: string
  name: string
}

export function Sidebar({ isOpen, onClose, onCafeName, savedName }: SidebarProps) {
  const { user, logout, switchCafe, isOwner } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [cafeName, setCafeName] = useState('')
  useEffect(() => { onCafeName?.(cafeName) }, [cafeName, onCafeName])
  const [cafeList, setCafeList] = useState<CafeOption[]>([])
  const [switcherOpen, setSwitcherOpen] = useState(false)
  useEffect(() => { setSwitcherOpen(false) }, [location.pathname])
  const switcherButtonRef = useRef<HTMLButtonElement | null>(null)
  // Below xl the closed drawer only slides off-canvas, which hides it from
  // sight alone: its links, cafe switcher and Sign Out stayed in the tab order
  // and the accessibility tree. When the viewport cannot be queried, assume the
  // always-visible layout so nothing is ever wrongly hidden.
  const isDesktop = useMediaQuery(DESKTOP_SIDEBAR_QUERY, true)
  const isDrawerHidden = !isDesktop && !isOpen
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const navRef = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef(false)

  // The drawer sits before the top bar in the DOM, so a keyboard user who opens
  // it would otherwise Tab away from it rather than into it.
  useEffect(() => {
    const justOpened = !!isOpen && !wasOpenRef.current
    wasOpenRef.current = !!isOpen
    if (justOpened && !isDesktop) closeButtonRef.current?.focus()
  }, [isOpen, isDesktop])

  useEffect(() => {
    let cancelled = false
    setCafeName('')
    setCafeList([])
    if (!user) return
    let listRequest: Promise<CafeOption[]> | null = null
    const loadList = () => {
      listRequest ??= api.get<{ success: boolean; cafes: CafeOption[] }>('/cafe/list').then(({ data }) => {
        const cafes = data.cafes || []
        if (!cancelled) setCafeList(cafes)
        return cafes
      }).catch(() => [])
      return listRequest
    }
    api.get('/cafe/me').then(({ data }) => {
      if (!cancelled) setCafeName(data?.cafe?.name || '')
    }).catch((error) => {
      if (cancelled || error?.response?.status !== 402) return
      // The lapsed owner's allowed location metadata still identifies this tab's cafe.
      void loadList().then((cafes) => {
        if (!cancelled) setCafeName(cafes.find((cafe) => cafe._id === user.activeCafeId)?.name || '')
      })
    })

    if (user.cafeIds && user.cafeIds.length > 1) {
      void loadList()
    }
    return () => { cancelled = true }
  }, [user?.id, user?.activeCafeId, user?.cafeIds?.length])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleNavClick = () => {
    onClose?.()
  }

  const handleDrawerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isDesktop || !isOpen) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose?.()
      return
    }
    if (event.key !== 'Tab') return
    const controls = Array.from(navRef.current?.querySelectorAll<HTMLElement>(
      'a[href],button,input,select,textarea,[tabindex]'
    ) ?? []).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled')
      && !el.closest('[hidden],[inert],[aria-hidden="true"]')
      && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden')
    const first = controls[0], last = controls[controls.length - 1]
    if (!first || !last) { event.preventDefault(); return }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const isPathActive = (path: string, exact?: boolean) => {
    if (exact) return location.pathname === path
    return location.pathname === path || location.pathname.startsWith(`${path}/`)
  }

  const isItemActive = (item: NavItem) => {
    const paths = [{ path: item.to, exact: item.exact }, ...(item.activePaths ?? [])]
    return paths.some(({ path, exact }) => isPathActive(path, exact))
  }

  const visibleSections: NavSection[] = navSections.map((section) => {
    if (section.label !== 'Setup' || !isOwner) return section
    return {
      ...section,
      items: [
        { label: 'Team', to: '/team', icon: Users, exact: true },
        ...section.items,
      ],
    }
  })

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-dim z-40 xl:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <nav
        ref={navRef}
        id={SIDEBAR_ID}
        onKeyDown={handleDrawerKeyDown}
        aria-label="Main"
        inert={isDrawerHidden}
        aria-hidden={isDrawerHidden || undefined}
        className={cn(
          'fixed left-0 top-0 h-full w-[236px] bg-sheet border-r border-border flex flex-col z-50 transition-transform duration-200',
          'max-xl:-translate-x-full',
          isOpen && 'max-xl:translate-x-0',
          'xl:translate-x-0'
        )}
      >
        <div className="h-18 px-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <img src={guavaIcon} alt="" className="w-8 h-8 object-contain shrink-0" />
            <div>
              <div className="font-bold text-xl tracking-tight">Your Guava</div>
              {(user?.cafeIds?.length ?? 0) < 2 && <p className="max-w-32 min-h-4 truncate text-muted text-xs">{savedName ?? cafeName}</p>}
            </div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} className="xl:hidden text-muted hover:text-text p-1" aria-label="Close navigation">
            <X className="w-4 h-4" />
          </button>
        </div>

        {user && user.cafeIds && user.cafeIds.length > 1 && (
          <div className="px-3 pt-3 pb-1">
            <div className="relative" onKeyDown={(event) => {
              if (event.key !== 'Escape' || !switcherOpen) return
              event.preventDefault()
              event.stopPropagation()
              setSwitcherOpen(false)
              switcherButtonRef.current?.focus()
            }}>
              <button
                ref={switcherButtonRef}
                onClick={() => setSwitcherOpen(!switcherOpen)}
                aria-expanded={switcherOpen}
                aria-haspopup="listbox"
                aria-label="Switch active cafe"
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface border border-border text-sm text-text hover:border-rule transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Store className="w-3.5 h-3.5 shrink-0 text-muted" />
                  <span className="truncate">{savedName ?? (cafeName || 'Select cafe')}</span>
                </div>
                <ChevronDown className={cn('w-3.5 h-3.5 shrink-0 text-muted transition-transform', switcherOpen && 'rotate-180')} />
              </button>
              {switcherOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-border rounded-lg z-50 overflow-hidden">
                  {cafeList.map((cafe) => (
                    <button
                      key={cafe._id}
                      onClick={() => {
                        setSwitcherOpen(false)
                        if (cafe._id !== user.activeCafeId) {
                          switchCafe(cafe._id)
                        }
                      }}
                      className={cn(
                        'w-full text-left px-3 py-2 text-sm transition-colors',
                        cafe._id === user.activeCafeId
                          ? 'bg-guava-red/10 text-guava-red-text'
                          : 'text-muted hover:bg-surface-2 hover:text-text'
                      )}
                    >
                      {cafe._id === user.activeCafeId ? savedName ?? cafe.name : cafe.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* The <nav> landmark is the drawer itself, so the link list is a plain
            container: one named navigation landmark instead of two unnamed ones. */}
        <div className="flex-1 px-3 py-4 overflow-y-auto">
          {visibleSections.map((section) => (
            <div key={section.label} className="mb-3 not-first:pt-3 not-first:border-t last:mb-0">
              <p className="sr-only">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const { label, to, icon: Icon } = item
                  const active = isItemActive(item)

                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={handleNavClick}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 px-3 min-h-11 py-2 rounded-xl text-[15px] font-medium transition-colors group relative',
                        active
                          ? 'bg-guava-red/10 text-brand'
                          : 'text-muted hover:text-text hover:bg-surface-2'
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-5 h-5 shrink-0',
                          active ? 'text-guava-red-text' : 'text-muted group-hover:text-text'
                        )}
                      />
                      <span>{label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="px-3 pb-4 pt-3 border-t border-border">
          <div className="px-3 py-2 mb-1">
            <p className="text-text text-sm font-medium truncate">{user?.name ?? '-'}</p>
            <p className="text-muted text-xs truncate">{user?.email ?? '-'}</p>
          </div>
          <button
            onClick={handleLogout}
            aria-label="Sign out"
            className="w-full flex items-center gap-3 px-3 min-h-11 py-2 rounded-xl text-[15px] font-medium text-muted hover:text-text hover:bg-surface-2 transition-colors group"
          >
            <LogOut className="w-5 h-5 shrink-0 group-hover:text-danger transition-colors" />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>
    </>
  )
}
