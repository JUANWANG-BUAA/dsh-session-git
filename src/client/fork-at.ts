import { executeFork, type ForkOutcome, type SessionGitPort } from '../policy/execute-fork.ts'
import { eventsFromTurnEndSeqs, listForkableTurns } from '../policy/fork-plan.ts'

export interface ForkAtInput {
  sessionId: string
  selectedTurnEndSeq: number
  turnEndSeqs: readonly number[]
  entry: 'picker' | 'turnTail'
  selectedIsTranscriptTail: boolean
  sourceTitle?: string
}

/**
 * UI → `executeFork`. Rebuilds the host-boundary view from in-window
 * `turn/end` seqs so the picker does not need the raw log.
 */
export function forkAt(port: SessionGitPort, input: ForkAtInput): Promise<ForkOutcome> {
  const events = eventsFromTurnEndSeqs(input.turnEndSeqs)
  return executeFork(port, {
    sessionId: input.sessionId,
    entry: input.entry,
    selectedTurnEndSeq: input.selectedTurnEndSeq,
    completedTurns: listForkableTurns(events),
    events,
    selectedIsTranscriptTail: input.selectedIsTranscriptTail,
    ...(input.sourceTitle === undefined ? {} : { sourceTitle: input.sourceTitle }),
  })
}

/**
 * turnTail `select`: only closed turns with an integer `turn/end` seq.
 * Whether this turn is the transcript tail is decided later by
 * `selectHistoricalTurnTail` inside the component (the chain select cannot
 * see later chat nodes).
 */
export function selectHistoricalTurnTailSlot(owner: {
  turn: { end?: { seq?: number }; status?: string }
}): { turnEndSeq: number } | null {
  const turnEndSeq = owner.turn.end?.seq
  if (turnEndSeq === undefined || !Number.isInteger(turnEndSeq) || turnEndSeq < 0) return null
  if (owner.turn.status === 'open') return null
  return { turnEndSeq }
}

export type LoadOlderResult =
  | { ok: true }
  | { ok: false; messageKey: 'error.load-older-failed' }

/** `session.loadOlder` with a stable failure key. Never throws. */
export async function loadOlderOrExplain(
  loadOlder: (sessionId: string) => Promise<void>,
  sessionId: string,
): Promise<LoadOlderResult> {
  try {
    await loadOlder(sessionId)
    return { ok: true }
  } catch {
    return { ok: false, messageKey: 'error.load-older-failed' }
  }
}
