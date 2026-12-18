#!/usr/bin/env node
// Runtime scroll check for the UI overhaul gate (queue row Q-09). Stills are not taken here.
//
// For every route in src/App.tsx it loads the running portal in an isolated headless Chromium and:
//   - measures horizontal scroll at the gate widths (default 1440, 1024, 768 and 390): the page's own
//     overflow plus the outermost elements that stick out past the right edge without an inner scroller;
//   - records the API request set (method and normalised path) and console errors at the first width,
//     so a before and an after report can be compared for "request set unchanged".
// It writes report.json and report.md to --out and exits 1 if any route scrolls sideways, or a protected
// route lands on /login.
//
// No Playwright is installed in this repo (never npm install here). Point PW_CORE at an existing
// playwright-core package folder whose Chromium build is already downloaded:
//   $env:PW_CORE = 'C:\path\to\node_modules\playwright-core'
//   node scripts/ui-scroll.mjs --out C:\dev\your-guava\_orchy\evidence\scroll-after
// Options: --base <portal url> (default http://127.0.0.1:15175), --api <api url> (default
// http://127.0.0.1:15055/api), --routes /today,/login (filter), --widths 1440,1024,768,390.
// A branch build: --dist <its dist folder> serves those files at --base inside the browser (so the API still
// sees its usual origin), and --app <its src/App.tsx> takes the routes from that branch. Build it with
// NODE_ENV=development and an https VITE_API_URL, then point that URL back at the local http API in dist.
// Sign-in: GUAVA_EMAIL and GUAVA_PASSWORD are required. Use a walk user of your own organisation, never the shared
// demo account: limits are per person, and another lane's walk spends the same budget. One sign-in per run.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function parseArgs(argv) {
  const opts = {
    base: 'http://127.0.0.1:15175', api: 'http://127.0.0.1:15055/api', out: null, routes: null,
    widths: [1440, 1024, 768, 390], dist: null, app: path.join(ROOT, 'src', 'App.tsx'),
  }
  for (let i = 0; i < argv.length; i += 2) {
    const [key, value] = [argv[i], argv[i + 1]]
    if (value === undefined) throw new Error(`Missing value for ${key}`)
    if (key === '--base') opts.base = value.replace(/\/$/, '')
    else if (key === '--api') opts.api = value.replace(/\/$/, '')
    else if (key === '--out') opts.out = path.resolve(value)
    else if (key === '--routes') opts.routes = value.split(',').map((r) => r.trim()).filter(Boolean)
    else if (key === '--widths') opts.widths = value.split(',').map(Number)
    else if (key === '--dist') opts.dist = path.resolve(value)
    else if (key === '--app') opts.app = path.resolve(value)
    else throw new Error(`Unknown option ${key}`)
  }
  if (!opts.out) throw new Error('--out <folder> is required')
  if (!process.env.GUAVA_EMAIL || !process.env.GUAVA_PASSWORD) throw new Error('Set GUAVA_EMAIL and GUAVA_PASSWORD to a walk user of your own')
  return opts
}

// Routes come from the router, so a new page is checked without editing this script.
export function routesFromApp(source) {
  const routes = []
  const seen = new Map()
  // A pathless layout route (`<Route element={<Portal />}>`, PR10) guards everything nested in it, up to its
  // closing tag. Its children are self-closing, so the first `</Route>` after it closes it.
  const guarded = [...source.matchAll(/<Route element=\{<\w+ \/>\}>/g)].map((m) => {
    const end = source.indexOf('</Route>', m.index)
    return [m.index, end === -1 ? source.length : end]
  })
  const pattern = /<Route path="([^"]+)" element=\{(<Protected(?:Page|Route)>)?<([\w.]+)/g
  for (const match of source.matchAll(pattern)) {
    const [, routePath, protectedTag, component] = match
    if (component === 'Navigate' || routePath === '/') continue
    const isProtected = Boolean(protectedTag) || guarded.some(([start, end]) => match.index > start && match.index < end)
    if (routePath === '*') {
      routes.push({ path: '/no-such-page', component: 'NotFound', isProtected, aliases: [] })
      continue
    }
    const key = `${component}|${isProtected}`
    if (seen.has(key)) { seen.get(key).aliases.push(routePath); continue }
    const route = { path: routePath, component, isProtected, aliases: [] }
    seen.set(key, route)
    routes.push(route)
  }
  return routes
}

// Only the sign-in page belongs on /login. Any other route that ends there measured the sign-in form, not itself,
// so it fails whether or not it was read as protected (PR10's nested routes once read as public and passed this way).
export function landedOnLogin(routeUrl, finalPath) {
  return finalPath.startsWith('/login') && !routeUrl.startsWith('/login')
}

// Ids and query values are normalised so a before and after run compare line for line.
export function normaliseRequest(method, url, apiBase) {
  const parsed = new URL(url)
  const apiPath = new URL(apiBase).pathname.replace(/\/$/, '')
  let route = parsed.pathname.startsWith(apiPath) ? parsed.pathname.slice(apiPath.length) || '/' : parsed.pathname
  route = route.split('/').map((part) => (/^[a-f0-9]{24}$/i.test(part) ? ':id' : /^\d+$/.test(part) ? ':n' : part)).join('/')
  const keys = [...new Set(parsed.searchParams.keys())].sort()
  return `${method} ${route}${keys.length ? `?${keys.join('&')}` : ''}`
}

function loadPlaywright() {
  const dir = process.env.PW_CORE
  if (!dir) throw new Error('Set PW_CORE to an existing playwright-core package folder (see the header of this script).')
  return createRequire(path.join(path.resolve(dir), 'package.json'))('./index.js')
}

// Every full page load calls POST /auth/refresh, and the auth limiter is shared by every lane on the stack.
// So each context loads the portal once and moves between routes inside the app (pushState plus popstate,
// which the router listens to).
async function openInApp(page, url) {
  await page.evaluate((u) => { window.history.pushState({}, '', u); window.dispatchEvent(new PopStateEvent('popstate')) }, url)
}

function watch(page, opts) {
  const state = { inflight: 0, requests: new Set(), failures: [], consoleErrors: [] }
  const isApiCall = (req) => ['xhr', 'fetch'].includes(req.resourceType())
  page.on('request', (req) => {
    if (!isApiCall(req)) return
    state.inflight += 1
    if (req.url().startsWith(opts.api)) state.requests.add(normaliseRequest(req.method(), req.url(), opts.api))
  })
  const done = (req) => { if (isApiCall(req)) state.inflight = Math.max(0, state.inflight - 1) }
  page.on('requestfinished', done)
  page.on('requestfailed', done)
  // A 429 or 5xx means the page under test is an error shell, so its measurement proves nothing.
  page.on('response', (res) => {
    const status = res.status()
    if (res.url().startsWith(opts.api) && (status === 429 || status >= 500)) {
      state.failures.push(`${status} ${normaliseRequest(res.request().method(), res.url(), opts.api)}`)
    }
  })
  page.on('console', (msg) => { if (msg.type() === 'error') state.consoleErrors.push(msg.text().slice(0, 200)) })
  page.on('pageerror', (err) => state.consoleErrors.push(`pageerror: ${String(err.message).slice(0, 200)}`))
  state.clear = () => { state.requests.clear(); state.consoleErrors.length = 0 }
  return state
}

async function signIn(page, state, opts) {
  await page.goto(`${opts.base}/login`, { waitUntil: 'domcontentloaded' })
  await page.fill('#email', process.env.GUAVA_EMAIL)
  await page.fill('#password', process.env.GUAVA_PASSWORD)
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20000 }),
    page.click('button[type="submit"]'),
  ])
  await settle(page, state)
}

// The upload id is read from the Data Health upload list, so no extra API call is made.
async function resolveUrl(page, state, route) {
  if (route.path === '/uploads/:id') {
    await openInApp(page, '/data-health')
    await settle(page, state)
    const href = await page.locator('a[href^="/uploads/"]').first().getAttribute('href', { timeout: 3000 }).catch(() => null)
    return href ? { url: href } : { skipped: 'no upload in the Data Health list' }
  }
  // No code or state in the query: the callback page shows its refusal and exchanges nothing.
  if (route.path.includes('/:provider/')) return { url: route.path.replace(':provider', 'square') }
  return { url: route.path }
}

async function settle(page, state) {
  const deadline = Date.now() + 15000
  let quietSince = Date.now()
  while (Date.now() < deadline) {
    await page.waitForTimeout(100)
    if (state.inflight > 0) quietSince = Date.now()
    else if (Date.now() - quietSince >= 500) break
  }
  await page.waitForFunction(
    () => !document.querySelector('[aria-busy="true"], .animate-pulse, .animate-spin'),
    null, { timeout: 8000 },
  ).catch(() => {})
  await page.waitForTimeout(300)
}

// Runs in the page. Overflow is the page's own sideways scroll; offenders are the outermost elements that
// cross the right edge with no clipping or scrolling ancestor (they are cut off or cause the scroll).
export function measureInPage() {
  const vw = document.documentElement.clientWidth
  const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls}` : ''}${text ? ` "${text}"` : ''}`
  }
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true
    }
    return false
  }
  const flagged = new Set()
  const offenders = []
  const scrollers = []
  for (const el of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(el)
    if (['auto', 'scroll'].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
      scrollers.push({ el: describe(el), hidden: el.scrollWidth - el.clientWidth })
    }
    const r = el.getBoundingClientRect()
    if (!r.width || r.right <= vw + 1 || r.left >= vw || style.visibility === 'hidden') continue
    // Content of a closed <details> keeps its last layout but is not drawn, and remeasures when opened.
    if (el.checkVisibility && !el.checkVisibility()) continue
    if (style.position === 'fixed' && r.left >= 0 && r.width > vw) continue
    if (clippedByAncestor(el)) continue
    flagged.add(el)
    if (el.parentElement && flagged.has(el.parentElement)) continue
    offenders.push({ el: describe(el), right: Math.round(r.right), over: Math.round(r.right - vw) })
  }
  return { viewport: vw, overflow, offenders: offenders.slice(0, 8), scrollers: scrollers.slice(0, 8) }
}

// The route mounts once at the first width and is then resized through the others, as an owner turning a tablet
// would; remounting per width re-fetched the shell's calls and spent the demo user's global API budget
// (600 per 5 minutes). Requests are those made while the route mounts; calls the shell makes once per session
// (account, café list) show on the first route of each context only.
async function checkRoute(page, state, route, opts) {
  const result = { route: route.path, url: route.url, component: route.component, aliases: route.aliases, widths: {} }
  state.failures.length = 0
  await page.setViewportSize({ width: opts.widths[0], height: opts.widths[0] <= 390 ? 844 : 900 })
  // Sign-in lands on a route already; step off it so that route mounts (and makes its calls) like the rest.
  if (new URL(page.url()).pathname === route.url) {
    await openInApp(page, '/__ui-scroll-step-off')
    await settle(page, state)
  }
  state.clear()
  await openInApp(page, route.url)
  await settle(page, state)
  result.finalPath = new URL(page.url()).pathname
  result.requests = [...state.requests].sort()
  result.consoleErrors = [...new Set(state.consoleErrors)]
  for (const width of opts.widths) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 })
    await settle(page, state)
    const m = await page.evaluate(measureInPage)
    result.widths[width] = { ...m, pass: m.overflow <= 0 && m.offenders.length === 0 }
  }
  result.apiFailures = [...new Set(state.failures)]
  result.bouncedToLogin = landedOnLogin(route.url, result.finalPath)
  result.pass = !result.bouncedToLogin && !result.apiFailures.length && Object.values(result.widths).every((w) => w.pass)
  return result
}

function writeReport(opts, results, meta) {
  writeFileSync(path.join(opts.out, 'report.json'), JSON.stringify({ ...meta, results }, null, 2))
  const lines = [
    `# UI scroll check ${meta.when}`, '',
    `Portal ${meta.base} at ${meta.commit}. Widths ${opts.widths.join(', ')}.`,
    `Result: **${results.every((r) => r.pass) ? 'PASS' : 'FAIL'}**, ${results.filter((r) => !r.pass).length} of ${results.length} routes fail.`, '',
    `| Route | Page | Lands on | ${opts.widths.map((w) => `${w}`).join(' | ')} | API calls | API failures | Console errors |`,
    `|---|---|---|${opts.widths.map(() => '---|').join('')}---|---|---|`,
  ]
  for (const r of results) {
    if (r.skipped) { lines.push(`| ${r.route} | ${r.component} | skipped: ${r.skipped} |${opts.widths.map(() => ' |').join('')} | | |`); continue }
    const cells = opts.widths.map((w) => (r.widths[w].pass ? 'ok' : `**+${Math.max(r.widths[w].overflow, ...r.widths[w].offenders.map((o) => o.over))}px**`))
    lines.push(`| ${r.route} | ${r.component} | ${r.bouncedToLogin ? '**/login**' : r.finalPath} | ${cells.join(' | ')} | ${r.requests.length} | ${r.apiFailures.length ? `**${r.apiFailures.join(', ')}**` : 0} | ${r.consoleErrors.length} |`)
  }
  const failing = results.filter((r) => !r.skipped && !r.pass)
  if (failing.some((r) => Object.values(r.widths).some((m) => !m.pass))) lines.push('', '## What sticks out')
  for (const r of failing) {
    for (const [w, m] of Object.entries(r.widths)) {
      if (m.pass) continue
      lines.push('', `**${r.route} at ${w}** (page overflow ${m.overflow}px)`)
      for (const o of m.offenders) lines.push(`- ${o.el}: ${o.over}px past the edge`)
    }
  }
  writeFileSync(path.join(opts.out, 'report.md'), `${lines.join('\n')}\n`)
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' }

// Serves a built dist at the portal's own origin, falling back to index.html for app routes.
async function newContext(browser, opts) {
  const context = await browser.newContext()
  if (!opts.dist) return context
  await context.route(`${opts.base}/**`, (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/+/, '')
    let file = path.join(opts.dist, rel)
    if (!rel || !file.startsWith(opts.dist) || !existsSync(file) || !statSync(file).isFile()) file = path.join(opts.dist, 'index.html')
    return route.fulfill({ status: 200, body: readFileSync(file), contentType: TYPES[path.extname(file)] || 'application/octet-stream' })
  })
  return context
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  mkdirSync(opts.out, { recursive: true })
  let routes = routesFromApp(readFileSync(opts.app, 'utf8'))
  if (opts.routes) routes = routes.filter((r) => opts.routes.includes(r.path))
  const { chromium } = loadPlaywright()
  // A routed page has no address space, so Chromium's local-network checks would block its calls to the local API.
  const args = opts.dist ? ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights'] : []
  const browser = await chromium.launch({ headless: true, args })
  const results = []
  try {
    const publicPage = await (await newContext(browser, opts)).newPage()
    const publicState = watch(publicPage, opts)
    await publicPage.goto(`${opts.base}/login`, { waitUntil: 'domcontentloaded' })
    await settle(publicPage, publicState)
    const signedInPage = await (await newContext(browser, opts)).newPage()
    const signedInState = watch(signedInPage, opts)
    await signIn(signedInPage, signedInState, opts)
    for (const route of routes) {
      const [page, state] = route.isProtected ? [signedInPage, signedInState] : [publicPage, publicState]
      const target = await resolveUrl(page, state, route)
      if (target.skipped) { results.push({ route: route.path, component: route.component, skipped: target.skipped, pass: true }); continue }
      const result = await checkRoute(page, state, { ...route, url: target.url }, opts)
      results.push(result)
      console.log(`${result.pass ? 'ok  ' : 'FAIL'} ${result.url}${result.apiFailures.length ? ` (API ${result.apiFailures.join(', ')})` : ''}`)
    }
  } finally {
    await browser.close()
  }
  let commit = 'unknown'
  try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim() } catch { /* not a checkout */ }
  writeReport(opts, results, { when: new Date().toISOString(), base: opts.dist ? `${opts.base} serving ${opts.dist}` : opts.base, commit: `${commit} (this checkout; the served build may differ)` })
  const failed = results.filter((r) => !r.pass).length
  console.log(`${failed ? 'FAIL' : 'PASS'}: ${failed} of ${results.length} routes fail. Report: ${path.join(opts.out, 'report.md')}`)
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err.message || err); process.exitCode = 2 })
}
