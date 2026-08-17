import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveHostForkBoundary } from '../src/policy/host-boundary.ts'

function log(types: string[]): { type: string; seq: number }[] {
  return types.map((type, seq) => ({ type, seq }))
}

function twoClosedTurns() {
  return log([
    'turn/start', 'user/message', 'turn/end',
    'turn/start', 'user/message', 'turn/end',
  ])
}

describe('resolveHostForkBoundary (lock to harness 0.1.0-rc.5)', () => {
  it('cuts at the first turn/end with seq >= atSeq', () => {
    const events = twoClosedTurns()
    assert.deepEqual(resolveHostForkBoundary(events, 2), { kind: 'cut', turnEndSeq: 2 })
    assert.deepEqual(resolveHostForkBoundary(events, 0), { kind: 'cut', turnEndSeq: 2 })
    assert.deepEqual(resolveHostForkBoundary(events, 5), { kind: 'cut', turnEndSeq: 5 })
  })

  it('retargets to the latest completed turn when atSeq is omitted', () => {
    assert.deepEqual(resolveHostForkBoundary(twoClosedTurns(), undefined), {
      kind: 'retargeted-to-latest',
      turnEndSeq: 5,
    })
  })

  it('retargets to the latest completed turn when atSeq is past the log end', () => {
    assert.deepEqual(resolveHostForkBoundary(twoClosedTurns(), 999), {
      kind: 'retargeted-to-latest',
      turnEndSeq: 5,
    })
  })

  it('does not clip backward when atSeq sits in an open turn', () => {
    const events = log([
      'turn/start', 'user/message', 'turn/end',
      'turn/start', 'user/message',
    ])
    assert.deepEqual(resolveHostForkBoundary(events, 4), { kind: 'unavailable' })
  })

  it('is unavailable when the log has no turn/end', () => {
    assert.deepEqual(resolveHostForkBoundary(log(['turn/start', 'user/message']), 0), { kind: 'unavailable' })
    assert.deepEqual(resolveHostForkBoundary([], undefined), { kind: 'unavailable' })
  })
})
