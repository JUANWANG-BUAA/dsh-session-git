/** One durable session-log event, as the host fork path sees it. */
export interface LogEvent {
  type: string
  seq: number
}

/** A completed turn the UI may offer as a fork cut. */
export interface CompletedTurn {
  /** 1-based turn number from the conversation snapshot, when known. */
  turn?: number
  /**
   * Exact `turn/end` seq. This is what we send as `atSeq`.
   * Assistant-message seqs are not accepted: the host would still find this
   * turn/end, but identity-equality is easier to test and cannot drift.
   */
  turnEndSeq: number
  /** Short user-visible preview; never sent on the wire. */
  preview?: string
}

export type ForkEntry = 'picker' | 'turnTail'

export type ForkRefuseCode =
  | 'no-completed-turn'
  | 'unknown-boundary'
  | 'would-retarget-to-latest'
  | 'turn-open'
  | 'official-owns-tail'
  | 'not-an-integer-seq'
  | 'history-gap'
  | 'events-not-monotonic'
  | 'in-flight'

export interface ForkRefuse {
  kind: 'refuse'
  code: ForkRefuseCode
  /** Locale key under the session-git namespace. */
  messageKey: string
}

export interface ForkCall {
  kind: 'call'
  sessionId: string
  /** Integer `turn/end` seq; never omitted, never greater than lastSeq. */
  atSeq: number
}

export type ForkDecision = ForkRefuse | ForkCall

export type SessionOrigin = 'subagent'

export interface FamilySession {
  id: string
  parentId?: string
  origin?: SessionOrigin
  title: string
  running: boolean
  blank?: boolean
  updatedAt: number
}

export type FamilyNodeKind = 'session' | 'missing' | 'filtered-subagent' | 'cycle'

export interface FamilyNode {
  id: string
  kind: FamilyNodeKind
  parentId?: string
  title: string
  running: boolean
  blank?: boolean
  updatedAt: number
}

export interface FamilyTree {
  /** Nearest ordinary (non-subagent) ancestor of `currentId`, or current itself. */
  rootId: string
  currentId: string
  nodes: ReadonlyMap<string, FamilyNode>
  /** Child ids, sorted by updatedAt desc then id asc. */
  children: ReadonlyMap<string, readonly string[]>
}

export type ForkFailureCode =
  | 'fork-unavailable'
  | 'session-not-found'
  | 'workspace-attach-failed'
  | 'title-invalid'
  | 'open-failed'
  | 'invalid-child-id'
  | 'internal'
  | 'unknown'

export interface ClassifiedForkFailure {
  code: ForkFailureCode
  retryable: boolean
  /** Child may already exist (rename / workspace attach ran after create). */
  childMayExist: boolean
  messageKey: string
}
