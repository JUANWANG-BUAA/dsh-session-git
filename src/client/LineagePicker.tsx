import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { ForkOutcome } from '../policy/execute-fork.ts'
import { familySessionsFromList, familyView } from '../policy/family-view.ts'
import { pickerTurnsFromWindow } from '../policy/picker-turns.ts'
import { FamilyTreeView } from './FamilyTreeView.tsx'
import { loadOlderOrExplain, type ForkAtInput } from './fork-at.ts'
import { NS, type SessionGitKey } from './locales.ts'
import css from './LineagePicker.module.css'

export interface LineagePickerInjected {
  forkAt: (input: ForkAtInput & { entry: 'picker' }) => Promise<ForkOutcome>
  loadOlder: (sessionId: string) => Promise<void>
  openSession: (sessionId: string) => void
}

export type LineagePickerProps =
  PropsRuntime<'conversation.session.header.utilities'>
  & PropsLocale<typeof NS>
  & InjectFace<LineagePickerInjected>

function messageOf(outcome: ForkOutcome, t: LineagePickerProps['t']): string | null {
  if (outcome.kind === 'ok') {
    return outcome.titleWarning === undefined ? null : t('titleWarning.rename-failed')
  }
  return t(outcome.messageKey as SessionGitKey)
}

/**
 * Header entry: pick a completed turn, then `executeFork` with that exact
 * `turn/end` seq. Does not fork on the trigger click.
 */
export function LineagePicker({
  sessionId,
  useSession,
  useSessions,
  t,
  forkAt,
  loadOlder,
  openSession,
}: LineagePickerProps): ReactNode {
  const origin = useSessions(list => list.byId[sessionId]?.origin)
  const sourceTitle = useSessions(list => list.byId[sessionId]?.title)
  const family = useSessions(list => familyView(familySessionsFromList(list), sessionId))
  const turnEnds = useSession(snapshot => snapshot.turnEnds)
  const turnTimings = useSession(snapshot => snapshot.turnTimings)
  const nodes = useSession(snapshot => snapshot.nodes)
  const hasMore = useSession(snapshot => snapshot.hasMore)
  const loadingOlder = useSession(snapshot => snapshot.loadingOlder)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const mounted = useRef(true)
  const busyRef = useRef(false)
  const rootRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent): void => {
      if (rootRef.current?.contains(event.target as Node) === true) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (origin === 'subagent') return null

  const rows = pickerTurnsFromWindow({
    turnEnds,
    turnTimings,
    nodes,
  })
  const turnEndSeqs = rows.map(row => row.turnEndSeq)

  const run = (selectedTurnEndSeq: number, selectedIsTranscriptTail: boolean): void => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setStatus(null)
    void forkAt({
      sessionId,
      selectedTurnEndSeq,
      turnEndSeqs,
      entry: 'picker',
      selectedIsTranscriptTail,
      ...(sourceTitle === undefined ? {} : { sourceTitle }),
    }).then((outcome) => {
      if (!mounted.current) return
      setStatus(messageOf(outcome, t))
      if (outcome.kind === 'ok') setOpen(false)
    }).catch(() => {
      if (!mounted.current) return
      setStatus(t('error.unknown'))
    }).finally(() => {
      busyRef.current = false
      if (mounted.current) setBusy(false)
    })
  }

  return (
    <span className={css.root} ref={rootRef}>
      <button
        type="button"
        className={css.button}
        disabled={busy}
        aria-busy={busy}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t('action.label')}
        data-testid="session-git-lineage"
        onClick={() => {
          setStatus(null)
          setOpen(current => !current)
        }}
      >
        <span>{busy ? t('action.busy') : t('action.label')}</span>
      </button>
      {open ? (
        <div className={css.panel} role="dialog" aria-label={t('action.label')}>
          {family.kind === 'hidden' ? null : family.kind === 'empty' ? (
            <div className={css.heading}>{t('family.empty')}</div>
          ) : (
            <>
              <div className={css.heading}>{t('family.label')}</div>
              <FamilyTreeView
                tree={family.tree}
                t={(key) => t(key)}
                onOpen={(id) => {
                  setOpen(false)
                  if (id !== sessionId) openSession(id)
                }}
              />
            </>
          )}
          <div className={`${css.heading} ${css.cuts}`}>{t('action.choose')}</div>
          <div role="listbox" aria-label={t('action.choose')}>
          {rows.length === 0 ? <div className={css.empty}>{t('picker.empty')}</div> : null}
          {rows.map((row) => (
            <button
              key={row.turnEndSeq}
              type="button"
              className={css.row}
              role="option"
              disabled={busy}
              onClick={() => { run(row.turnEndSeq, row.isLatest) }}
            >
              <span className={css.meta}>
                {t('picker.turn', { turn: row.turn ?? row.turnEndSeq })}
                {row.isLatest ? ` · ${t('picker.latest')}` : ''}
                {row.endedAt === undefined ? '' : ` · ${new Date(row.endedAt).toLocaleString()}`}
              </span>
              {row.preview === '' ? null : <span className={css.preview}>{row.preview}</span>}
            </button>
          ))}
          {hasMore ? (
            <button
              type="button"
              className={css.loadOlder}
              disabled={busy || loadingOlder}
              onClick={() => {
                void loadOlderOrExplain(loadOlder, sessionId).then((result) => {
                  if (!mounted.current || result.ok) return
                  setStatus(t(result.messageKey))
                })
              }}
            >
              {loadingOlder ? t('picker.loadingOlder') : t('picker.loadOlder')}
            </button>
          ) : null}
          </div>
          {status === null ? null : <div className={css.status} role="status">{status}</div>}
        </div>
      ) : status === null ? null : (
        <span className={css.status} role="status">{status}</span>
      )}
    </span>
  )
}
