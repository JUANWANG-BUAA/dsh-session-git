import { classifyForkFailure } from './fork-error.ts'
import { planFork, type PlanForkInput } from './fork-plan.ts'
import { FORK_SIDE_EFFECTS, nextForkTitle } from './side-effects.ts'
import type { ClassifiedForkFailure, ForkRefuse, ForkRefuseCode } from './types.ts'

/** One in-flight Host fork per source session. Separate turnTail buttons
 *  each have their own React state, so the UI busy flag cannot serialize
 *  them; this lock is the backstop that prevents two children. */
const inFlightSources = new Set<string>()

function refuse(code: ForkRefuseCode): ForkRefuse {
  return { kind: 'refuse', code, messageKey: `error.${code}` }
}

export interface SessionGitPort {
  fork(opts: { sessionId: string; atSeq: number }): Promise<string>
  open(id: string): void
  rename?(id: string, title: string): Promise<void>
  loadOlder?(id: string): Promise<void>
}

export type ForkOutcome =
  | { kind: 'refuse' } & ForkRefuse
  | { kind: 'ok'; childId: string; titleWarning?: 'rename-failed' }
  | { kind: 'fail' } & ClassifiedForkFailure

/**
 * Only path that may call Host fork. Preflight uses `planFork`; RPC omits
 * `increaseTitle`; rename is best-effort; source session is never archived
 * or cancelled; child is opened only after we have an id.
 */
export async function executeFork(
  port: SessionGitPort,
  input: PlanForkInput & { sourceTitle?: string },
): Promise<ForkOutcome> {
  const decision = planFork(input)
  if (decision.kind === 'refuse') return decision
  if (inFlightSources.has(decision.sessionId)) return refuse('in-flight')
  inFlightSources.add(decision.sessionId)
  try {
    let childId: string
    try {
      childId = await port.fork({
        sessionId: decision.sessionId,
        atSeq: decision.atSeq,
      })
    } catch (error: unknown) {
      return { kind: 'fail', ...classifyForkFailure(error) }
    }

    if (typeof childId !== 'string' || childId.length === 0) {
      return {
        kind: 'fail',
        code: 'invalid-child-id',
        retryable: true,
        childMayExist: true,
        messageKey: 'error.invalid-child-id',
      }
    }

    let titleWarning: 'rename-failed' | undefined
    if (
      FORK_SIDE_EFFECTS.renameAfterFork
      && input.sourceTitle !== undefined
      && port.rename !== undefined
    ) {
      try {
        await port.rename(childId, nextForkTitle(input.sourceTitle))
      } catch {
        titleWarning = 'rename-failed'
      }
    }

    try {
      port.open(childId)
    } catch {
      return {
        kind: 'fail',
        code: 'open-failed',
        retryable: true,
        childMayExist: true,
        messageKey: 'error.open-failed',
      }
    }

    return titleWarning === undefined
      ? { kind: 'ok', childId }
      : { kind: 'ok', childId, titleWarning }
  } finally {
    inFlightSources.delete(decision.sessionId)
  }
}
