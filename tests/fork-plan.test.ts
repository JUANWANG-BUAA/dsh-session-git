import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { officialOwnsTranscriptTail, selectHistoricalTurnTail, TURN_TAIL_CHAIN_PRIORITY } from '../src/policy/coexistence.ts'
import { eventsFromTurnEndSeqs, listForkableTurns, planFork } from '../src/policy/fork-plan.ts'
import type { LogEvent } from '../src/policy/types.ts'

const events: LogEvent[] = [
  { type: 'turn/start', seq: 0 },
  { type: 'user/message', seq: 1 },
  { type: 'turn/end', seq: 2 },
  { type: 'turn/start', seq: 3 },
  { type: 'user/message', seq: 4 },
  { type: 'turn/end', seq: 5 },
]

const completed = listForkableTurns(events)

describe('planFork', () => {
  it('sends the exact turn/end seq for a historical picker cut', () => {
    assert.deepEqual(planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: false,
    }), { kind: 'call', sessionId: 's1', atSeq: 2 })
  })

  it('allows the picker to fork the latest completed turn (explicit choice)', () => {
    assert.deepEqual(planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 5,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: true,
    }), { kind: 'call', sessionId: 's1', atSeq: 5 })
  })

  it('refuses turnTail on the official transcript tail', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'turnTail',
      selectedTurnEndSeq: 5,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: true,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'official-owns-tail')
  })

  it('allows turnTail on an earlier completed turn', () => {
    assert.deepEqual(planFork({
      sessionId: 's1',
      entry: 'turnTail',
      selectedTurnEndSeq: 2,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: false,
    }), { kind: 'call', sessionId: 's1', atSeq: 2 })
  })

  it('refuses a seq that is not a listed turn/end (no silent clip)', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 4,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'unknown-boundary')
  })

  it('refuses atSeq past the log end so the host cannot retarget to latest', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 999,
      completedTurns: [...completed, { turnEndSeq: 999 }],
      events,
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'would-retarget-to-latest')
  })

  it('refuses fractional seqs (interrupted-turn frozen nodes)', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2.1,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'not-an-integer-seq')
  })

  it('refuses an empty completed-turn list', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 0,
      completedTurns: [],
      events: [{ type: 'turn/start', seq: 0 }],
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'no-completed-turn')
  })

  it('refuses a listed seq that is not an exact turn/end in the loaded events', () => {
    const suffix = events.filter(event => event.seq >= 3)
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: [{ turnEndSeq: 2 }, { turnEndSeq: 5 }],
      events: suffix,
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'unknown-boundary')
  })

  it('forks the first completed turn when it is the only listed turn/end', () => {
    const firstOnly = [
      { type: 'turn/start', seq: 0 },
      { type: 'user/message', seq: 1 },
      { type: 'turn/end', seq: 2 },
    ]
    assert.deepEqual(planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: listForkableTurns(firstOnly),
      events: firstOnly,
      selectedIsTranscriptTail: true,
    }), { kind: 'call', sessionId: 's1', atSeq: 2 })
  })

  it('keeps an earlier cut while a later turn is still open (not clipped to latest)', () => {
    const running = [
      ...events,
      { type: 'turn/start', seq: 6 },
      { type: 'user/message', seq: 7 },
    ]
    assert.deepEqual(planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: listForkableTurns(running),
      events: running,
      selectedIsTranscriptTail: false,
    }), { kind: 'call', sessionId: 's1', atSeq: 2 })
  })

  it('refuses an open selected turn instead of clipping backward', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: completed,
      events,
      selectedIsTranscriptTail: false,
      selectedTurnOpen: true,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'turn-open')
  })

  it('refuses a non-monotonic event list', () => {
    const decision = planFork({
      sessionId: 's1',
      entry: 'picker',
      selectedTurnEndSeq: 2,
      completedTurns: [{ turnEndSeq: 2 }],
      events: [
        { type: 'turn/end', seq: 2 },
        { type: 'turn/start', seq: 1 },
      ],
      selectedIsTranscriptTail: false,
    })
    assert.equal(decision.kind, 'refuse')
    if (decision.kind === 'refuse') assert.equal(decision.code, 'events-not-monotonic')
  })
})

describe('eventsFromTurnEndSeqs', () => {
  it('sorts, dedupes, and drops non-integer seqs', () => {
    assert.deepEqual(eventsFromTurnEndSeqs([5, 2, 2, 2.1, -1, 5]), [
      { type: 'turn/end', seq: 2 },
      { type: 'turn/end', seq: 5 },
    ])
  })
})

describe('selectHistoricalTurnTail', () => {
  it('hides the last completed turn and keeps earlier ones', () => {
    assert.equal(selectHistoricalTurnTail({ turnEndSeq: 5, latestCompletedTurnEndSeq: 5 }), false)
    assert.equal(selectHistoricalTurnTail({ turnEndSeq: 2, latestCompletedTurnEndSeq: 5 }), true)
    assert.equal(selectHistoricalTurnTail({ turnEndSeq: 2, latestCompletedTurnEndSeq: undefined }), false)
  })

  it('officialOwnsTranscriptTail is turnTail-only', () => {
    assert.equal(officialOwnsTranscriptTail({ entry: 'picker', selectedIsTranscriptTail: true }), false)
    assert.equal(officialOwnsTranscriptTail({ entry: 'turnTail', selectedIsTranscriptTail: true }), true)
  })

  it('registers behind default-priority chain occupants such as produced-files', () => {
    assert.equal(TURN_TAIL_CHAIN_PRIORITY > 0, true)
  })
})
