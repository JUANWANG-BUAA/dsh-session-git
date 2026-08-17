import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { NS } from './locales.ts'
import css from './ParentChip.module.css'

export interface ParentChipInjected {
  openParent: (id: string) => void
}

export type ParentChipProps =
  PropsRuntime<'conversation.session.header.utilities'>
  & PropsLocale<typeof NS>
  & InjectFace<ParentChipInjected>

/** Read-only parent session chip. Hidden when this session has no parent. */
export function ParentChip({
  sessionId,
  useSessions,
  t,
  openParent,
}: ParentChipProps): ReactNode {
  const summary = useSessions(list => list.byId[sessionId])
  const parentId = summary?.parentId
  const parent = useSessions(list => (parentId === undefined ? undefined : list.byId[parentId]))
  if (summary?.origin === 'subagent') return null
  if (parentId === undefined) return null
  const label = parent?.displayTitle ?? parent?.title ?? t('parent.missing')
  const missing = parent === undefined

  return (
    <button
      type="button"
      className={css.chip}
      disabled={missing}
      title={t('parent.label')}
      aria-label={`${t('parent.label')}: ${label}`}
      data-testid="session-git-parent"
      onClick={() => {
        if (!missing) openParent(parentId)
      }}
    >
      {t('parent.label')} · {label}
    </button>
  )
}
