import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { forkAt, loadOlderOrExplain, selectHistoricalTurnTailSlot } from '../src/client/fork-at.ts'
import { createSessionGitPort } from '../src/client/session-git-port.ts'
import { TestSessions } from './support/test-sessions.ts'

function port(sessions: TestSessions) {
  return createSessionGitPort({ sessions } as never)
}

describe('forkAt (3.6 / 3.10)', () => {
  it('forks turn 1 with that exact atSeq even when no earlier turn/end exists', async () => {
    const sessions = new TestSessions()
    const outcome = await forkAt(port(sessions), {
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      turnEndSeqs: [2],
      entry: 'picker',
      selectedIsTranscriptTail: true,
      sourceTitle: 'Roadmap',
    })
    assert.deepEqual(outcome, { kind: 'ok', childId: 'child' })
    const fork = sessions.calls.find(call => call.method === 'fork')
    assert.deepEqual(fork?.args, [{ sessionId: 'source', atSeq: 2 }])
    assert.equal('increaseTitle' in (fork?.args[0] as object), false)
    assert.deepEqual(
      sessions.calls.filter(call => call.method === 'open').map(call => call.args),
      [['child']],
    )
  })

  it('forks a middle turn; atSeq is that turn/end, not the latest', async () => {
    const sessions = new TestSessions()
    const outcome = await forkAt(port(sessions), {
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      turnEndSeqs: [2, 8, 15],
      entry: 'picker',
      selectedIsTranscriptTail: false,
      sourceTitle: 'Roadmap',
    })
    assert.equal(outcome.kind, 'ok')
    const fork = sessions.calls.find(call => call.method === 'fork')
    assert.deepEqual(fork?.args, [{ sessionId: 'source', atSeq: 2 }])
    assert.notEqual((fork?.args[0] as { atSeq: number }).atSeq, 15)
    assert.equal(sessions.calls.some(call => call.method === 'open'), true)
  })

  it('still forks an earlier completed turn while a later turn is in progress (not in turnEnds)', async () => {
    const sessions = new TestSessions()
    const outcome = await forkAt(port(sessions), {
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      turnEndSeqs: [2, 8],
      entry: 'picker',
      selectedIsTranscriptTail: false,
    })
    assert.equal(outcome.kind, 'ok')
    assert.deepEqual(sessions.calls.find(call => call.method === 'fork')?.args, [
      { sessionId: 'source', atSeq: 2 },
    ])
  })

  it('turnTail select skips an open turn (no button match)', () => {
    assert.equal(selectHistoricalTurnTailSlot({
      turn: { end: { seq: 8 }, status: 'open' },
    }), null)
    assert.deepEqual(selectHistoricalTurnTailSlot({
      turn: { end: { seq: 8 }, status: 'closed' },
    }), { turnEndSeq: 8 })
  })

  it('does not call fork when the selected seq is not a loaded turn/end', async () => {
    const sessions = new TestSessions()
    const outcome = await forkAt(port(sessions), {
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      turnEndSeqs: [8, 15],
      entry: 'picker',
      selectedIsTranscriptTail: false,
    })
    assert.equal(outcome.kind, 'refuse')
    if (outcome.kind === 'refuse') assert.equal(outcome.code, 'unknown-boundary')
    assert.equal(sessions.calls.some(call => call.method === 'fork'), false)
  })
})

describe('loadOlderOrExplain', () => {
  it('returns ok when loadOlder resolves', async () => {
    const result = await loadOlderOrExplain(async () => undefined, 'source')
    assert.deepEqual(result, { ok: true })
  })

  it('explains a failed loadOlder without throwing', async () => {
    const result = await loadOlderOrExplain(async () => {
      throw new Error('disconnected')
    }, 'source')
    assert.deepEqual(result, { ok: false, messageKey: 'error.load-older-failed' })
  })
})
