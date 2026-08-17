import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { classifyForkFailure } from '../src/policy/fork-error.ts'
import { executeFork } from '../src/policy/execute-fork.ts'
import { FORK_SIDE_EFFECTS, nextForkTitle } from '../src/policy/side-effects.ts'
import type { LogEvent } from '../src/policy/types.ts'

const events: LogEvent[] = [
  { type: 'turn/start', seq: 0 },
  { type: 'user/message', seq: 1 },
  { type: 'turn/end', seq: 2 },
]

const baseInput = {
  sessionId: 'source',
  entry: 'picker' as const,
  selectedTurnEndSeq: 2,
  completedTurns: [{ turnEndSeq: 2 }],
  events,
  selectedIsTranscriptTail: false,
}

describe('nextForkTitle', () => {
  const cases = [
    ['Roadmap', 'Roadmap (1)'],
    ['Roadmap (1)', 'Roadmap (2)'],
    ['计划（1）', '计划（2）'],
    ['计划 （9）', '计划 （10）'],
  ] as const
  for (const [from, to] of cases) {
    it(`matches official increment ${from} → ${to}`, () => {
      assert.equal(nextForkTitle(from), to)
    })
  }

  it('does not interpret markup in the source title', () => {
    assert.equal(
      nextForkTitle('<script>alert(1)</script>'),
      '<script>alert(1)</script> (1)',
    )
  })
})

describe('FORK_SIDE_EFFECTS', () => {
  it('never archives, cancels, prompts, or omits atSeq on the combined RPC', () => {
    assert.equal(FORK_SIDE_EFFECTS.archiveSource, false)
    assert.equal(FORK_SIDE_EFFECTS.cancelSource, false)
    assert.equal(FORK_SIDE_EFFECTS.autoPrompt, false)
    assert.equal(FORK_SIDE_EFFECTS.prefillComposer, false)
    assert.equal(FORK_SIDE_EFFECTS.increaseTitleOnRpc, false)
  })
})

describe('executeFork', () => {
  it('forks with an explicit atSeq, then opens; does not archive or prompt', async () => {
    const calls: unknown[] = []
    const outcome = await executeFork(
      {
        fork: async (opts) => {
          calls.push(['fork', opts])
          return 'child'
        },
        open: (id) => { calls.push(['open', id]) },
        rename: async (id, title) => { calls.push(['rename', id, title]) },
      },
      { ...baseInput, sourceTitle: 'Roadmap' },
    )
    assert.deepEqual(outcome, { kind: 'ok', childId: 'child' })
    assert.deepEqual(calls, [
      ['fork', { sessionId: 'source', atSeq: 2 }],
      ['rename', 'child', 'Roadmap (1)'],
      ['open', 'child'],
    ])
  })

  it('still opens the child when rename fails (does not lose the id)', async () => {
    const opened: string[] = []
    const outcome = await executeFork(
      {
        fork: async () => 'child',
        open: (id) => { opened.push(id) },
        rename: async () => {
          throw new Error('fork child rename failed: title-invalid: rejected')
        },
      },
      { ...baseInput, sourceTitle: 'Roadmap' },
    )
    assert.deepEqual(outcome, { kind: 'ok', childId: 'child', titleWarning: 'rename-failed' })
    assert.deepEqual(opened, ['child'])
  })

  it('does not call fork when preflight refuses', async () => {
    let forked = false
    const outcome = await executeFork(
      {
        fork: async () => {
          forked = true
          return 'child'
        },
        open: () => undefined,
      },
      { ...baseInput, selectedTurnEndSeq: 99, completedTurns: [{ turnEndSeq: 99 }] },
    )
    assert.equal(outcome.kind, 'refuse')
    assert.equal(forked, false)
  })

  it('surfaces host errors instead of swallowing them', async () => {
    const outcome = await executeFork(
      {
        fork: async () => {
          throw Object.assign(new Error('nope'), { code: 'fork-unavailable' })
        },
        open: () => undefined,
      },
      baseInput,
    )
    assert.equal(outcome.kind, 'fail')
    if (outcome.kind === 'fail') {
      assert.equal(outcome.code, 'fork-unavailable')
      assert.equal(outcome.retryable, false)
    }
  })

  it('does not open when the host returns an empty child id', async () => {
    let opened = false
    const outcome = await executeFork(
      {
        fork: async () => '',
        open: () => { opened = true },
      },
      baseInput,
    )
    assert.equal(outcome.kind, 'fail')
    if (outcome.kind === 'fail') {
      assert.equal(outcome.code, 'invalid-child-id')
      assert.equal(outcome.childMayExist, true)
    }
    assert.equal(opened, false)
  })

  it('keeps childMayExist when open throws after a successful fork', async () => {
    const outcome = await executeFork(
      {
        fork: async () => 'child',
        open: () => {
          throw new Error('navigation failed')
        },
      },
      baseInput,
    )
    assert.equal(outcome.kind, 'fail')
    if (outcome.kind === 'fail') {
      assert.equal(outcome.code, 'open-failed')
      assert.equal(outcome.childMayExist, true)
    }
  })

  it('refuses a second fork of the same source while the first is in flight', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const first = executeFork(
      {
        fork: async () => {
          await gate
          return 'child-a'
        },
        open: () => undefined,
      },
      baseInput,
    )
    const second = await executeFork(
      {
        fork: async () => 'child-b',
        open: () => undefined,
      },
      baseInput,
    )
    assert.equal(second.kind, 'refuse')
    if (second.kind === 'refuse') {
      assert.equal(second.code, 'in-flight')
      assert.equal(second.messageKey, 'error.in-flight')
    }
    release()
    const settled = await first
    assert.deepEqual(settled, { kind: 'ok', childId: 'child-a' })
  })

  it('allows another fork after the in-flight one finishes', async () => {
    const first = await executeFork(
      { fork: async () => 'child-a', open: () => undefined },
      baseInput,
    )
    const second = await executeFork(
      { fork: async () => 'child-b', open: () => undefined },
      baseInput,
    )
    assert.deepEqual(first, { kind: 'ok', childId: 'child-a' })
    assert.deepEqual(second, { kind: 'ok', childId: 'child-b' })
  })

  it('does not block a fork of a different source session', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const first = executeFork(
      {
        fork: async () => {
          await gate
          return 'child-a'
        },
        open: () => undefined,
      },
      baseInput,
    )
    const other = await executeFork(
      {
        fork: async () => 'child-other',
        open: () => undefined,
      },
      { ...baseInput, sessionId: 'other-source' },
    )
    assert.deepEqual(other, { kind: 'ok', childId: 'child-other' })
    release()
    assert.deepEqual(await first, { kind: 'ok', childId: 'child-a' })
  })
})

describe('classifyForkFailure', () => {
  it('marks workspace-attach-failed as child-may-exist', () => {
    const classified = classifyForkFailure({ code: 'workspace-attach-failed' })
    assert.equal(classified.code, 'workspace-attach-failed')
    assert.equal(classified.childMayExist, true)
    assert.equal(classified.retryable, true)
  })

  it('never returns an empty classification', () => {
    assert.equal(classifyForkFailure('boom').code, 'unknown')
    assert.equal(classifyForkFailure('boom').messageKey, 'error.unknown')
  })

  it('reads SessionForkError.rpcError.code', () => {
    const classified = classifyForkFailure({
      rpcError: { code: 'fork-unavailable', message: 'open turn' },
    })
    assert.equal(classified.code, 'fork-unavailable')
    assert.equal(classified.childMayExist, false)
  })
})
