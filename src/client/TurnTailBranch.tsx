import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { ForkOutcome } from '../policy/execute-fork.ts'
import { selectHistoricalTurnTail } from '../policy/coexistence.ts'
import { NS, type SessionGitKey } from './locales.ts'
import css from './TurnTailBranch.module.css'

export interface TurnTailMatch {
  turnEndSeq: number
}

export interface TurnTailBranchInjected {
  forkAt: (input: {
    sessionId: string
    selectedTurnEndSeq: number
    turnEndSeqs: readonly number[]
    entry: 'turnTail'
    selectedIsTranscriptTail: boolean
    sourceTitle?: string
  }) => Promise<ForkOutcome>
}

export type TurnTailBranchProps =
  PropsRuntime<'conversation.chat.turnTail'>
  & PropsLocale<typeof NS>
  & InjectFace<TurnTailBranchInjected>
  & { matched: TurnTailMatch }

/**
 * Historical turn-tail control. The last completed turn is hidden so the
 * official Branch button remains the only tail control.
 */
export function TurnTailBranch({
  sessionId,
  useSession,
  useSessions,
  t,
  matched,
  forkAt,
}: TurnTailBranchProps): ReactNode {
  const origin = useSessions(list => list.byId[sessionId]?.origin)
  const sourceTitle = useSessions(list => list.byId[sessionId]?.title)
  const turnEnds = useSession(snapshot => snapshot.turnEnds)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const mounted = useRef(true)
  const busyRef = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const latest = [...turnEnds.values()].reduce<number | undefined>(
    (max, seq) => (max === undefined || seq > max ? seq : max),
    undefined,
  )
  const onTail = !selectHistoricalTurnTail({
    turnEndSeq: matched.turnEndSeq,
    latestCompletedTurnEndSeq: latest,
  })

  if (origin === 'subagent' || onTail) return null

  const run = (): void => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setStatus(null)
    void forkAt({
      sessionId,
      selectedTurnEndSeq: matched.turnEndSeq,
      turnEndSeqs: [...turnEnds.values()],
      entry: 'turnTail',
      selectedIsTranscriptTail: false,
      ...(sourceTitle === undefined ? {} : { sourceTitle }),
    }).then((outcome) => {
      if (!mounted.current) return
      if (outcome.kind === 'ok') {
        setStatus(outcome.titleWarning === undefined ? null : t('titleWarning.rename-failed'))
        return
      }
      setStatus(t(outcome.messageKey as SessionGitKey))
    }).catch(() => {
      if (!mounted.current) return
      setStatus(t('error.unknown'))
    }).finally(() => {
      busyRef.current = false
      if (mounted.current) setBusy(false)
    })
  }

  return (
    <span className={css.root}>
      <button
        type="button"
        className={css.button}
        disabled={busy}
        aria-busy={busy}
        aria-label={t('turnTail.label')}
        data-testid="session-git-turn-tail"
        onClick={run}
      >
        {busy ? t('action.busy') : t('turnTail.label')}
      </button>
      {status === null ? null : <span className={css.status} role="status">{status}</span>}
    </span>
  )
}
