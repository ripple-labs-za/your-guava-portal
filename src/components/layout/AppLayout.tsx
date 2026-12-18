import {
  createContext,
  useContext,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Outlet, useLocation } from 'react-router'
import { CafeNameContext } from './CafeNameContext'
import { BottomBar } from './BottomBar'
import { Sidebar, SIDEBAR_ID } from './Sidebar'
import { TopToolbar } from './TopToolbar'

/** Skip-link target and the id every page's main region carries. */
export const MAIN_CONTENT_ID = 'main-content'
/** The single `<h1>` per screen, also the accessible name of `<main>`. */
export const PAGE_TITLE_ID = 'app-page-title'

export interface RouteFocusContextValue {
  /**
   * True once the app has navigated at least once. The shell only takes focus
   * when this is set, so a cold page load leaves the user where they landed.
   */
  shouldFocusMain: boolean
  /** Publishes the new page title to the app's persistent polite live region. */
  announcePage: (title: string) => void
}

/**
 * Supplied by `RouteFocusProvider` in `App.tsx`. The inert default keeps
 * AppLayout usable on its own (page tests, storybook-style renders) without
 * hijacking focus.
 */
export const RouteFocusContext = createContext<RouteFocusContextValue>({
  shouldFocusMain: false,
  announcePage: () => {},
})

interface AppLayoutProps {
  children: ReactNode
  title?: ReactNode
}

type PageHeading = { pathname: string; title: ReactNode }
const HeadingContext = createContext<((page: PageHeading) => void) | null>(null)

/** Keep the frame mounted while only the route outlet changes or suspends. */
export function PortalLayout() {
  const { pathname } = useLocation()
  const [heading, setHeading] = useState<PageHeading | null>(null)
  return (
    <HeadingContext.Provider value={setHeading}>
      <Shell title={heading?.pathname === pathname ? heading.title : undefined}>
        <Suspense fallback={
          <div className="loading-feedback text-sm text-muted" role="status">Loading page…</div>
        }>
          <Outlet />
        </Suspense>
      </Shell>
    </HeadingContext.Provider>
  )
}

export function AppLayout({ children, title }: AppLayoutProps) {
  const publishHeading = useContext(HeadingContext)
  const { pathname } = useLocation()
  // The page owns its title (including dynamic upload names). Publish before paint.
  useLayoutEffect(() => {
    publishHeading?.({ pathname, title })
  }, [publishHeading, pathname, title])

  if (publishHeading) return <>{children}</>
  return <Shell title={title}>{children}</Shell>
}

function Shell({ children, title }: AppLayoutProps) {
  const [cafeName, setCafeName] = useState('')
  const [savedName, setSavedName] = useState<string>()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const { shouldFocusMain, announcePage } = useContext(RouteFocusContext)
  const { pathname } = useLocation()

  const focusedPath = useRef<string | null>(null)
  useLayoutEffect(() => {
    setSidebarOpen(false)
    focusedPath.current = null
    if (!window.location.hash && window.scrollY) window.scrollTo(0, 0)
  }, [pathname])

  // A client-side route change leaves focus on whatever was clicked - usually a
  // sidebar link - so a screen reader is never told the page changed and the
  // next Tab carries on through the navigation. Move focus to the main region
  // and announce its title instead. `shouldFocusMain` stays false until the
  // first real navigation, so the initial paint is untouched.
  useLayoutEffect(() => {
    if (!shouldFocusMain || !title || focusedPath.current === pathname) return
    focusedPath.current = pathname
    mainRef.current?.focus({ preventScroll: true })
    const pageTitle = headingRef.current?.textContent?.trim()
    if (pageTitle) announcePage(pageTitle)
  }, [shouldFocusMain, pathname, announcePage, title])

  // Fragment navigation alone does not move focus in every browser, and it
  // leaves a stray hash behind, so drive the skip link from script.
  const focusMain = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    mainRef.current?.focus()
  }

  const closeSidebar = () => {
    if (!sidebarOpen) return
    setSidebarOpen(false)
    // Without this the drawer's focused control is destroyed and focus falls
    // back to <body>, stranding keyboard users at the top of the document.
    menuButtonRef.current?.focus()
  }

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        onClick={focusMain}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-60 focus:rounded-lg focus:border focus:border-guava-green/50 focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-text focus:outline-none focus:ring-2 focus:ring-guava-green"
      >
        Skip to content
      </a>

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} onCafeName={setCafeName} savedName={savedName} />

      <div className="xl:ml-[236px] flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="shell-header flex items-center justify-between gap-2">
          <div className="shell-identity min-w-0">
            <p className="xl:hidden min-h-4 text-xs truncate text-muted font-medium mb-1">{savedName ?? cafeName}</p>
            {title && (
              <h1
                ref={headingRef}
                id={PAGE_TITLE_ID}
                className="text-text text-[1.85rem] xl:text-4xl font-semibold tracking-tight flex min-w-0 flex-wrap items-center gap-2 whitespace-normal wrap-break-word"
              >
                {title}
              </h1>
            )}
          </div>
          <TopToolbar />
        </header>

        {/* Main Content */}
        <main
          ref={mainRef}
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          aria-labelledby={title ? PAGE_TITLE_ID : undefined}
          className="shell-content flex-1 focus:outline-none"
        >
          <CafeNameContext.Provider value={setSavedName}>{children}</CafeNameContext.Provider>
        </main>
        <BottomBar buttonRef={menuButtonRef} controls={SIDEBAR_ID}
          open={sidebarOpen} onOpen={() => setSidebarOpen(true)} />
      </div>
    </div>
  )
}
