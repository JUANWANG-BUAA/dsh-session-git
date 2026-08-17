import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { en, zh } from '../src/client/locales.ts'
import type { ForkFailureCode, ForkRefuseCode } from '../src/policy/types.ts'

const refuseCodes: ForkRefuseCode[] = [
  'no-completed-turn',
  'unknown-boundary',
  'would-retarget-to-latest',
  'turn-open',
  'official-owns-tail',
  'not-an-integer-seq',
  'history-gap',
  'events-not-monotonic',
  'in-flight',
]

const failureCodes: ForkFailureCode[] = [
  'fork-unavailable',
  'session-not-found',
  'workspace-attach-failed',
  'title-invalid',
  'open-failed',
  'invalid-child-id',
  'internal',
  'unknown',
]

describe('locales', () => {
  it('covers every refuse and failure code in zh and en', () => {
    const zhKeys = Object.keys(zh)
    const enKeys = Object.keys(en)
    assert.deepEqual(zhKeys, enKeys)
    for (const code of refuseCodes) {
      assert.equal(`error.${code}` in zh, true, `zh missing error.${code}`)
      assert.equal(`error.${code}` in en, true, `en missing error.${code}`)
    }
    for (const code of failureCodes) {
      assert.equal(`error.${code}` in zh, true, `zh missing error.${code}`)
      assert.equal(`error.${code}` in en, true, `en missing error.${code}`)
    }
  })

  it('never uses 回滚 or 撤销 in product copy', () => {
    for (const text of Object.values(zh)) {
      assert.equal(/回滚|撤销/.test(text), false, text)
    }
    for (const text of Object.values(en)) {
      assert.equal(/\brewind\b|\bundo\b/i.test(text), false, text)
    }
  })

  it('explains a failed loadOlder', () => {
    assert.equal('error.load-older-failed' in zh, true)
    assert.equal('error.load-older-failed' in en, true)
  })
})
