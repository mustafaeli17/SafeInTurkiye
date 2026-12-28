import { Children, isValidElement, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

// Keep the app's local form state between renders while simulating auth changes in another tab.
const tab = vi.hoisted(() => ({
  auth: { session: null as null | { user: { id: string } }, isStaff: false, loading: false, accessError: false },
  slots: [] as unknown[], index: 0, effects: [] as Array<() => void | (() => void)>,
}))
vi.mock('../hooks/useSupabaseAuth', () => ({ useSupabaseAuth: () => tab.auth }))
vi.mock('../hooks/useSafeAiPilotAccess', () => ({ useSafeAiPilotAccess: () => false, usePilotHomeQuestion: () => [''] }))
vi.mock('../lib/browserNavigation', () => ({ useBrowserLocation: () => '/tr' }))
vi.mock('../lib/seo', async actual => ({ ...await actual<typeof import('../lib/seo')>(), updateSearchHead: () => {} }))
vi.mock('react', async actual => ({
  ...await actual<typeof import('react')>(),
  useCallback: (callback: unknown) => callback,
  useRef: (current: unknown) => ({ current }),
  useEffect: (effect: () => void) => tab.effects.push(effect),
  useState(initial: unknown) {
    const index = tab.index++
    if (!(index in tab.slots)) tab.slots[index] = typeof initial === 'function' ? initial() : initial
    return [tab.slots[index], (value: unknown) => {
      tab.slots[index] = typeof value === 'function' ? value(tab.slots[index]) : value
    }]
  },
}))

function renderTab() {
  tab.index = 0
  tab.effects = []
  const tree = App({ initialLanguage: 'tr' })
  for (const effect of tab.effects) {
    const cleanup = effect()
    if (cleanup) cleanup()
  }
  const fields: Record<string, any> = {}
  function collect(node: ReactNode) {
    Children.forEach(node, child => {
      if (!isValidElement<Record<string, any>>(child)) return
      const { title, autoComplete, children } = child.props
      if (title || autoComplete) fields[title || autoComplete] = child.props
      collect(children)
    })
  }
  collect(tree)
  return fields
}

beforeEach(() => {
  tab.auth = { session: null, isStaff: false, loading: false, accessError: false }
  tab.slots = []
  vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { hash: '', assign: vi.fn() }, scrollTo: () => {} }))
  vi.stubGlobal('document', { documentElement: {} })
})
afterEach(() => vi.unstubAllGlobals())

it('dismisses the open staff login on verification in another tab without navigating or retaining a password', () => {
  renderTab()['Giriş yap'].onClick()
  renderTab().username.onChange({ target: { value: 'draft@example.test' } })
  renderTab()['current-password'].onChange({ target: { value: 'draft' } })
  tab.auth.session = { user: { id: 'other-tab' } }
  tab.auth.loading = true
  expect(renderTab()['current-password'].value).toBe('draft')
  tab.auth.loading = false
  tab.auth.isStaff = true
  renderTab()
  const verified = renderTab()
  expect(verified['current-password']).toBeUndefined()
  expect(verified['CMS Studio']).toBeDefined()
  expect(window.location.assign).not.toHaveBeenCalled()
  tab.auth.session = null
  tab.auth.isStaff = false
  const signedOut = renderTab()
  expect(signedOut['current-password']).toBeUndefined()
  signedOut['Giriş yap'].onClick()
  expect(renderTab().username.value).toBe('')
  expect(renderTab()['current-password'].value).toBe('')
})

it('does not close the form on an unverified profile or open admin on a public page', () => {
  renderTab()['Giriş yap'].onClick()
  tab.auth.session = { user: { id: 'guest' } }
  tab.auth.accessError = true
  renderTab()
  expect(renderTab()['current-password']).toBeDefined()
  expect(window.location.assign).not.toHaveBeenCalled()
})
