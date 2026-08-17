import { officialOwnsTranscriptTail } from './coexistence.ts'
import { resolveHostForkBoundary } from './host-boundary.ts'
import type {
  CompletedTurn, ForkDecision, ForkEntry, ForkRefuse, ForkRefuseCode, LogEvent,
} from './types.ts'

export interface PlanForkInput {
  sessionId: string
  entry: ForkEntry
  /** The `turn/end` seq the user picked. */
  selectedTurnEndSeq: number
  completedTurns: readonly CompletedTurn[]
  /** Full loaded prefix used to predict host behavior. */
  events: readonly LogEvent[]
  /** True when the selected turn still has a later chat node (official tail). */
  selectedIsTranscriptTail: boolean
  /**
   * True when this selected turn has started but not ended.
   * Completed-turn pickers should never set this; it is a backstop.
   */
  selectedTurnOpen?: boolean
}

function refuse(code: ForkRefuseCode): ForkRefuse {
  return { kind: 'refuse', code, messageKey: `error.${code}` }
}

function eventsAreStrictlyIncreasing(events: readonly LogEvent[]): boolean {
  for (let index = 1; index < events.length; index++) {
    const previous = events[index - 1]
    const next = events[index]
    if (previous === undefined || next === undefined) return false
    if (!(next.seq > previous.seq)) return false
  }
  return true
}

function hasExactTurnEnd(events: readonly LogEvent[], seq: number): boolean {
  return events.some(event => event.type === 'turn/end' && event.seq === seq)
}

/**
 * Decide whether we may call `sessions.fork`. Any path that would make the
 * host silently fork from the latest completed turn is refused.
 *
 * `ISessions.fork` floors a fractional `atSeq` (`Math.floor`) before the
 * wire. We refuse non-integers so 2.1 cannot become 2.
 */
export function planFork(input: PlanForkInput): ForkDecision {
  if (!Number.isInteger(input.selectedTurnEndSeq) || input.selectedTurnEndSeq < 0) {
    return refuse('not-an-integer-seq')
  }
  if (input.selectedTurnOpen === true) return refuse('turn-open')
  if (input.completedTurns.length === 0) return refuse('no-completed-turn')
  if (!eventsAreStrictlyIncreasing(input.events)) return refuse('events-not-monotonic')

  const listed = input.completedTurns.some(turn => turn.turnEndSeq === input.selectedTurnEndSeq)
  if (!listed) return refuse('unknown-boundary')

  if (!hasExactTurnEnd(input.events, input.selectedTurnEndSeq)) {
    const lastSeq = input.events.at(-1)?.seq ?? -1
    if (input.selectedTurnEndSeq > lastSeq) return refuse('would-retarget-to-latest')
    return refuse('unknown-boundary')
  }

  if (officialOwnsTranscriptTail({
    entry: input.entry,
    selectedIsTranscriptTail: input.selectedIsTranscriptTail,
  })) {
    return refuse('official-owns-tail')
  }

  const predicted = resolveHostForkBoundary(input.events, input.selectedTurnEndSeq)
  if (predicted.kind === 'retargeted-to-latest') return refuse('would-retarget-to-latest')
  if (predicted.kind === 'unavailable') return refuse('turn-open')
  if (predicted.turnEndSeq !== input.selectedTurnEndSeq) return refuse('history-gap')

  return {
    kind: 'call',
    sessionId: input.sessionId,
    atSeq: input.selectedTurnEndSeq,
  }
}

/** Turns the picker may list: unique completed `turn/end` only, in seq order. */
export function listForkableTurns(events: readonly LogEvent[]): CompletedTurn[] {
  const seen = new Set<number>()
  const turns: CompletedTurn[] = []
  for (const event of events) {
    if (event.type !== 'turn/end') continue
    if (!Number.isInteger(event.seq) || event.seq < 0) continue
    if (seen.has(event.seq)) continue
    seen.add(event.seq)
    turns.push({ turnEndSeq: event.seq })
  }
  return turns
}

/**
 * Rebuild the host-boundary view from in-window `turn/end` seqs.
 * Used when the conversation snapshot exposes `turnEnds` but not the raw log.
 */
export function eventsFromTurnEndSeqs(seqs: readonly number[]): LogEvent[] {
  const seen = new Set<number>()
  const events: LogEvent[] = []
  const ordered = [...seqs].sort((left, right) => left - right)
  for (const seq of ordered) {
    if (!Number.isInteger(seq) || seq < 0) continue
    if (seen.has(seq)) continue
    seen.add(seq)
    events.push({ type: 'turn/end', seq })
  }
  return events
}
