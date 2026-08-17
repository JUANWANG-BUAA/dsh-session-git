import type { ClientContext, SessionId } from '@deepseek-ai/dsh-client-runtime/client'
import type { SessionGitPort } from '../policy/execute-fork.ts'

/**
 * Adapt official `ISessions` to the stability port.
 * Never forwards `increaseTitle`; never omits `atSeq`.
 */
export function createSessionGitPort(ctx: ClientContext): SessionGitPort {
  return {
    async fork(opts) {
      return ctx.sessions.fork({
        sessionId: opts.sessionId as SessionId,
        atSeq: opts.atSeq,
      })
    },
    open(id) {
      ctx.sessions.open(id as SessionId)
    },
    async rename(id, title) {
      const session = ctx.sessions.binding(id as SessionId)?.session
      if (session === undefined) {
        throw new Error(`fork child "${id}" is not locally addressable`)
      }
      const renamed = await session.rename(title)
      if (!renamed.ok) {
        throw new Error(`fork child rename failed: ${renamed.error.code}: ${renamed.error.message}`)
      }
    },
    async loadOlder(id) {
      const session = ctx.sessions.binding(id as SessionId)?.session
      if (session === undefined) {
        throw new Error(`session "${id}" is not locally addressable`)
      }
      await session.loadOlder()
    },
  }
}
