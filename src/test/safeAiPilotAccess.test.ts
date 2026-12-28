import { beforeEach, expect, it, vi } from 'vitest'
import { useSafeAiPilotAccess, usePilotHomeQuestion } from '../hooks/useSafeAiPilotAccess'

// No DOM in this suite. Drive the effect and its cleanup as the auth session changes.
const env = vi.hoisted(() => ({
  check: vi.fn<() => Promise<boolean>>(),
  effect: undefined as undefined | (() => void | (() => void)),
  state: undefined as unknown,
}))
vi.mock('../services/safeAiPilot', () => ({ pilotBuild: true, canUseSafeAiPilot: env.check }))
vi.mock('react', () => ({
  useState: () => [env.state, (value: unknown) => { env.state = value }],
  useEffect: (effect: typeof env.effect) => { env.effect = effect },
}))
beforeEach(() => {
  env.state = undefined
  env.effect = undefined
  env.check.mockReset()
})

it('cannot grant access during session restoration or after signing out', async () => {
  let resolve!: (approved: boolean) => void
  env.check.mockReturnValue(new Promise(done => { resolve = done }))
  expect(useSafeAiPilotAccess(undefined, true)).toBeNull()
  env.effect!()
  expect(useSafeAiPilotAccess('owner', false)).toBeNull()
  const cleanup = env.effect!()
  if (cleanup) cleanup()
  expect(useSafeAiPilotAccess(undefined, false)).toBe(false)
  env.effect!()
  resolve(true)
  await new Promise(done => setTimeout(done, 0))
  expect(useSafeAiPilotAccess('owner', false)).toBeNull()
})

it('binds server approval to the current account and fails closed on a network failure', async () => {
  env.check.mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('offline'))
  expect(useSafeAiPilotAccess('owner', false)).toBeNull()
  env.effect!()
  await vi.waitFor(() => expect(useSafeAiPilotAccess('owner', false)).toBe(true))
  expect(useSafeAiPilotAccess('other', false)).toBeNull()
  env.effect!()
  await vi.waitFor(() => expect(useSafeAiPilotAccess('other', false)).toBe(false))
})

it.each([[true, false], [false, true], [null, true]] as const)(
  'drops the in-memory home question when access=%s and onGuide=%s', (access, onGuide) => {
    const [, submit] = usePilotHomeQuestion(true, false)
    submit('İstanbulkart nasıl alınır?')
    expect(usePilotHomeQuestion(true, true)[0]).toBe('İstanbulkart nasıl alınır?')
    expect(usePilotHomeQuestion(access, onGuide)[0]).toBe('')
    env.effect!()
    expect(usePilotHomeQuestion(true, true)[0]).toBe('')
  },
)
