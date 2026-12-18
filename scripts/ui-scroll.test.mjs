// Tests for the runtime scroll check's route reading. Run with: node --test scripts/ui-scroll.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routesFromApp, landedOnLogin } from './ui-scroll.mjs'

const byPath = (source) => Object.fromEntries(routesFromApp(source).map((r) => [r.path, r]))

test('reads protection from a ProtectedPage wrapper on each route (the per-page shape)', () => {
  const routes = byPath(`
      <Route path="/login" element={<Login />} />
      <Route path="/today" element={<ProtectedPage><Dashboard /></ProtectedPage>} />
      <Route path="/dashboard" element={<ProtectedPage><Dashboard /></ProtectedPage>} />
      <Route path="*" element={<ProtectedPage><AppLayout title="Page not found">`)
  assert.equal(routes['/login'].isProtected, false)
  assert.equal(routes['/today'].isProtected, true)
  assert.deepEqual(routes['/today'].aliases, ['/dashboard'])
  assert.equal(routes['/no-such-page'].isProtected, true)
})

test('treats every route nested in a protected layout route, or wrapped in ProtectedRoute, as protected (PR10)', () => {
  const routes = byPath(`
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/today" replace />} />
      <Route path="/integrations/:provider/callback" element={<ProtectedRoute><IntegrationCallback /></ProtectedRoute>} />
      <Route element={<Portal />}>
        <Route path="/today" element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/account" element={<Navigate to="/settings?section=account" replace />} />
        <Route path="/uploads/:id" element={<UploadDetail />} />
        <Route path="*" element={<AppLayout title="Page not found">
          <div>Not here</div>
        </AppLayout>} />
      </Route>
      <Route path="/public-after" element={<Public />} />`)
  assert.equal(routes['/login'].isProtected, false)
  assert.equal(routes['/integrations/:provider/callback'].isProtected, true)
  assert.equal(routes['/today'].isProtected, true)
  assert.deepEqual(routes['/today'].aliases, ['/dashboard'])
  assert.equal(routes['/uploads/:id'].isProtected, true)
  assert.equal(routes['/no-such-page'].isProtected, true)
  assert.equal(routes['/public-after'].isProtected, false)
  assert.equal(routes['/account'], undefined)
})

test('a route other than the sign-in page that lands on /login has failed, however it was classified', () => {
  assert.equal(landedOnLogin('/today', '/login'), true)
  assert.equal(landedOnLogin('/integrations/square/callback', '/login'), true)
  assert.equal(landedOnLogin('/login', '/login'), false)
  assert.equal(landedOnLogin('/signup', '/signup'), false)
  assert.equal(landedOnLogin('/today', '/today'), false)
})
