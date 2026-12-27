import { expect, test } from 'bun:test'
import { playDiagnosis } from './playDiagnosis'

const missing = {
  version: '26.3', issue: 'folder' as const, missing: [], detected: null, source_invalid: false,
}

test('access state takes precedence over resource warnings and errors from a prior attempt', () => {
  expect(playDiagnosis('checking', 'turtle_resources_prepare_failed', missing)).toBeUndefined()
  expect(playDiagnosis('denied', undefined, missing)?.action).toBe('verify-access')
  expect(playDiagnosis('signed-out', undefined, missing)?.action).toBe('account')
  expect(playDiagnosis('unavailable', undefined, missing)?.action).toBe('verify-access')
})

test('missing resources can be prepared and repaired without introducing a play lock', () => {
  expect(playDiagnosis('allowed', undefined, { ...missing, detected: 'B:/prepared' })).toBeUndefined()
  expect(playDiagnosis('allowed', undefined, missing)?.action).toBe('resources')
  expect(playDiagnosis('allowed', 'turtle_resources_source_invalid', missing)?.action).toBe('settings')
  expect(playDiagnosis('allowed', 'turtle_update_signature', missing)?.action).toBe('update')
  expect(playDiagnosis('allowed', 'turtle_start_failed', missing)?.action).toBe('retry')
})
