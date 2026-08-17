/**
 * CI-only fallback declarations for the DeepSeek Harness client packages.
 *
 * The harness monorepo's type declarations live in gitignored `lib/types/`
 * build outputs, so a fresh clone (CI) cannot resolve them. This file is
 * included ONLY by tsconfig.ci.json; local development uses the real
 * types from the sibling checkout instead.
 *
 * Shapes mirror the real contracts for exactly the surface this plugin
 * consumes.
 */

declare module '@deepseek-ai/dsh-client-runtime/client' {
  import type { Context } from '@deepseek-ai/cordis'

  export type SessionId = string

  export type ClientContext = Context & {
    effect: (callback: () => (() => void) | void, name?: string) => () => void
    locale: {
      register: (ns: string, dicts: { zh: object; en: object }) => () => void
    }
    slots: {
      inject: (name: string, factory: () => unknown) => () => void
      register: (options: object, component: unknown) => () => void
    }
    sessions: {
      fork: (opts: { sessionId: SessionId; atSeq?: number; increaseTitle?: boolean }) => Promise<SessionId>
      open: (id: SessionId) => void
      binding: (id: SessionId) => {
        session: {
          rename: (title: string) => Promise<
            | { ok: true }
            | { ok: false; error: { code: string; message: string } }
          >
          loadOlder: () => Promise<void>
        }
      } | undefined
    }
  }
}

declare module '@deepseek-ai/dsh-client-locale/client' {}

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  export interface TurnTailOwnerProps {
    turn: {
      end?: { seq?: number }
      status?: string
    }
    seq: number
    openFile: (path: string) => void
  }
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  /** Merged by client plugins; index signature so CI can compile without the harness. */
  export interface LocaleNamespaceMap {
    [namespace: string]: string
  }

  export type Translate<K extends string = string> =
    (key: K, params?: Record<string, unknown>) => string

  export type PropsLocale<N> = N extends keyof LocaleNamespaceMap & string
    ? { t: Translate<LocaleNamespaceMap[N] & string> }
    : { t: Translate }

  export type InjectFace<T> = T

  export type PropsRuntime<_K extends string = string> = {
    sessionId: string
    useSession: <T>(select: (snapshot: SessionSnapshot) => T) => T
    useSessions: <T>(select: (list: SessionList) => T) => T
  }

  export interface SessionSnapshot {
    turnEnds: ReadonlyMap<number, number>
    turnTimings?: ReadonlyMap<number, { readonly startTime: number; readonly endTime?: number }>
    nodes?: readonly {
      kind: string
      seq: number
      content?: readonly { type?: string; text?: string }[]
    }[]
    hasMore?: boolean
    loadingOlder?: boolean
  }

  export interface SessionList {
    ids: readonly string[]
    byId: Readonly<Record<string, {
      id: string
      title?: string
      displayTitle?: string
      parentId?: string
      origin?: 'subagent'
      running: boolean
      blank: boolean
      updatedAt: number
    }>>
  }
}
