/**
 * Browser half. Slot wiring uses `executeFork` only — never `ISessions.fork`
 * with a missing `atSeq` or `increaseTitle: true`. Components never see ctx.
 */

import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { TurnTailOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { resolveConfig, type Config } from './config.ts'
import { TURN_TAIL_CHAIN_PRIORITY } from '../policy/coexistence.ts'
import { forkAt, selectHistoricalTurnTailSlot } from './fork-at.ts'
import { LineagePicker, type LineagePickerInjected } from './LineagePicker.tsx'
import { ParentChip, type ParentChipInjected } from './ParentChip.tsx'
import { TurnTailBranch, type TurnTailBranchInjected } from './TurnTailBranch.tsx'
import { en, NS, zh, type SessionGitKey } from './locales.ts'
import { createSessionGitPort } from './session-git-port.ts'

export type { Config }

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'session-git': SessionGitKey
  }
}

export const inject = ['slots', 'locale', 'sessions']

export function apply(ctx: ClientContext, config: Config = {}): void {
  const resolved = resolveConfig(config)
  const port = createSessionGitPort(ctx)
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-git: dictionaries')

  ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'session-git-parent',
    order: 10,
    locale: NS,
    inject: (): ParentChipInjected => ({
      openParent: (id) => { port.open(id) },
    }),
  }, ParentChip))

  ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'session-git-lineage',
    order: 20,
    locale: NS,
    inject: (): LineagePickerInjected => ({
      forkAt: (input) => forkAt(port, input),
      loadOlder: async (id) => {
        if (port.loadOlder === undefined) return
        await port.loadOlder(id)
      },
      openSession: (id) => { port.open(id) },
    }),
  }, LineagePicker))

  if (!resolved.turnTail) return

  ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
    name: 'conversation.chat.turnTail',
    // Chain elects by `priority`, not list `id`/`order`. See TURN_TAIL_CHAIN_PRIORITY.
    priority: TURN_TAIL_CHAIN_PRIORITY,
    locale: NS,
    select: (owner: TurnTailOwnerProps) => selectHistoricalTurnTailSlot(owner),
    inject: (): TurnTailBranchInjected => ({
      forkAt: (input) => forkAt(port, input),
    }),
  }, TurnTailBranch))
}
