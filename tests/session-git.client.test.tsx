// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { apply, inject } from '../src/client/index.ts'
import { LineagePicker, type LineagePickerProps } from '../src/client/LineagePicker.tsx'
import { ParentChip, type ParentChipProps } from '../src/client/ParentChip.tsx'
import { TurnTailBranch, type TurnTailBranchProps } from '../src/client/TurnTailBranch.tsx'
import { zh } from '../src/client/locales.ts'
import { TURN_TAIL_CHAIN_PRIORITY } from '../src/policy/coexistence.ts'
import { TestSessions } from './support/test-sessions.ts'

afterEach(() => {
  cleanup()
})

function t(key: string, params?: Record<string, unknown>): string {
  const template = zh[key as keyof typeof zh]
  if (params === undefined) return template
  return template.replace(/\{(\w+)\}/gu, (_whole, name: string) => (
    params[name] === undefined ? `{${name}}` : String(params[name])
  ))
}

function fromStore<S>(state: S): <T>(select: (snapshot: S) => T) => T {
  return (select) => select(state)
}

/** Test doubles only fill the fields the component reads; real slot props are wider. */
function fakeProps<P>(value: object): P {
  return value as P
}

interface Registration {
  name?: string
  id?: string
  priority?: number
  order?: number
  inject?: () => {
    forkAt: (input: {
      sessionId: string
      selectedTurnEndSeq: number
      turnEndSeqs: readonly number[]
      entry: 'picker' | 'turnTail'
      selectedIsTranscriptTail: boolean
      sourceTitle?: string
    }) => Promise<unknown>
    loadOlder?: (id: string) => Promise<void>
  }
  select?: (owner: { turn: { end?: { seq?: number }; status?: string } }) => { turnEndSeq: number } | null
  component: unknown
}

function bench(config?: { turnTail?: boolean }) {
  const sessions = new TestSessions()
  const registrations: Registration[] = []
  const ctx = {
    sessions,
    effect: (fn: () => unknown) => fn(),
    locale: { register: () => () => undefined },
    slots: {
      inject: (_name: string, factory: () => unknown) => { factory() },
      register: (opts: Registration, component: unknown) => {
        registrations.push({ ...opts, component })
        return () => undefined
      },
    },
  }
  apply(ctx as never, config)
  return { sessions, registrations }
}

describe('session-git client apply (3.10 TestSessions-shaped double)', () => {
  it('injects slots, locale, and sessions', () => {
    expect(inject).toEqual(['slots', 'locale', 'sessions'])
  })

  it('forks with an explicit atSeq and then opens the child', async () => {
    const { sessions, registrations } = bench()
    const lineage = registrations.find(entry => entry.id === 'session-git-lineage')
    expect(lineage).toBeDefined()
    const injected = lineage?.inject?.()
    await injected?.forkAt({
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      turnEndSeqs: [2, 8],
      entry: 'picker',
      selectedIsTranscriptTail: false,
      sourceTitle: 'Roadmap',
    })
    const fork = sessions.calls.find(call => call.method === 'fork')
    expect(fork?.args).toEqual([{ sessionId: 'source', atSeq: 2 }])
    expect(fork?.args[0]).not.toHaveProperty('increaseTitle')
    expect(sessions.calls.some(call => call.method === 'open' && call.args[0] === 'child')).toBe(true)
  })

  it('can disable the historical turnTail slot via Config', () => {
    const on = bench()
    expect(on.registrations.some(entry => entry.id === 'session-git-parent')).toBe(true)
    expect(on.registrations.some(entry => entry.id === 'session-git-lineage')).toBe(true)
    expect(on.registrations.some(entry => entry.name === 'conversation.chat.turnTail')).toBe(true)
    const tail = on.registrations.find(entry => entry.name === 'conversation.chat.turnTail')
    expect(tail?.priority).toBe(TURN_TAIL_CHAIN_PRIORITY)
    expect(tail?.priority).toBeGreaterThan(0)
    expect(tail).not.toHaveProperty('order')
    expect(tail).not.toHaveProperty('id')
    const off = bench({ turnTail: false })
    expect(off.registrations.some(entry => entry.name === 'conversation.chat.turnTail')).toBe(false)
    expect(off.registrations.some(entry => entry.id === 'session-git-parent')).toBe(true)
    expect(off.registrations.some(entry => entry.id === 'session-git-lineage')).toBe(true)
  })

  it('turnTail select declines an open turn', () => {
    const { registrations } = bench()
    const tail = registrations.find(entry => entry.name === 'conversation.chat.turnTail')
    expect(tail?.select?.({ turn: { end: { seq: 8 }, status: 'open' } })).toBeNull()
    expect(tail?.select?.({ turn: { end: { seq: 8 }, status: 'closed' } })).toEqual({ turnEndSeq: 8 })
  })
})

describe('LineagePicker', () => {
  const snapshot = {
    turnEnds: new Map([[1, 2], [2, 8]]),
    turnTimings: new Map<number, { startTime: number; endTime?: number }>(),
    nodes: [
      { kind: 'user', seq: 1, content: [{ type: 'text', text: '第一轮' }] },
      { kind: 'user', seq: 5, content: [{ type: 'text', text: '第二轮' }] },
    ],
    hasMore: false,
    loadingOlder: false,
  }
  const list = {
    ids: ['source'],
    byId: {
      source: {
        id: 'source',
        title: 'Roadmap',
        displayTitle: 'Roadmap',
        running: false,
        blank: false,
        updatedAt: 1,
      },
    },
  }

  it('opens the list on click and only forks after a turn is chosen', async () => {
    const forkAt = vi.fn(async (_input: unknown) => ({ kind: 'ok' as const, childId: 'child' }))
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        forkAt,
        loadOlder: async () => undefined,
        openSession: () => undefined,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    expect(screen.getByText('还没有分支')).toBeTruthy()
    expect(forkAt).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('option', { name: /第 1 轮/ }))
    await waitFor(() => { expect(forkAt).toHaveBeenCalled() })
    expect(forkAt.mock.calls[0]?.[0]).toMatchObject({
      sessionId: 'source',
      selectedTurnEndSeq: 2,
      entry: 'picker',
      selectedIsTranscriptTail: false,
    })
  })

  it('renders a hostile user preview as text, not as HTML', () => {
    const hostile = {
      ...snapshot,
      nodes: [
        { kind: 'user', seq: 1, content: [{ type: 'text', text: '<img src=x onerror=alert(1)>' }] },
        { kind: 'user', seq: 5, content: [{ type: 'text', text: '<script>alert(1)</script>' }] },
      ],
    }
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'source',
        useSession: fromStore(hostile),
        useSessions: fromStore(list),
        t,
        forkAt: async () => ({ kind: 'ok' as const, childId: 'child' }),
        loadOlder: async () => undefined,
        openSession: () => undefined,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/)).toBeTruthy()
  })

  it('shows refuse copy from messageKey and keeps the source unopened', async () => {
    const forkAt = vi.fn(async () => ({
      kind: 'refuse' as const,
      code: 'no-completed-turn' as const,
      messageKey: 'error.no-completed-turn',
    }))
    const openSession = vi.fn()
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        forkAt,
        loadOlder: async () => undefined,
        openSession,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    fireEvent.click(screen.getByRole('option', { name: /第 1 轮/ }))
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(zh['error.no-completed-turn'])
    })
    expect(openSession).not.toHaveBeenCalled()
  })

  it('shows error.unknown when forkAt throws', async () => {
    const forkAt = vi.fn(async () => {
      throw new Error('boom')
    })
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        forkAt,
        loadOlder: async () => undefined,
        openSession: () => undefined,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    fireEvent.click(screen.getByRole('option', { name: /第 1 轮/ }))
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(zh['error.unknown'])
    })
  })

  it('draws the family tree and opens the parent session', () => {
    const familyList = {
      ids: ['parent', 'child'],
      byId: {
        parent: {
          id: 'parent',
          title: '甲',
          displayTitle: '甲',
          running: false,
          blank: false,
          updatedAt: 1,
        },
        child: {
          id: 'child',
          title: '甲 (1)',
          displayTitle: '甲 (1)',
          parentId: 'parent',
          running: false,
          blank: false,
          updatedAt: 2,
        },
      },
    }
    const openSession = vi.fn()
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'child',
        useSession: fromStore(snapshot),
        useSessions: fromStore(familyList),
        t,
        forkAt: async () => ({ kind: 'ok' as const, childId: 'other' }),
        loadOlder: async () => undefined,
        openSession,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    expect(screen.getByTestId('session-git-family-tree')).toBeTruthy()
    expect(screen.getByTestId('session-git-tree-current').textContent).toContain('甲 (1)')
    fireEvent.click(screen.getByTestId('session-git-tree-parent'))
    expect(openSession).toHaveBeenCalledWith('parent')
  })

  it('does not start a second picker fork while one is in flight', async () => {
    let resolveFork: (value: { kind: 'ok'; childId: string }) => void = () => undefined
    const forkAt = vi.fn(() => new Promise<{ kind: 'ok'; childId: string }>((resolve) => {
      resolveFork = resolve
    }))
    const screen = render(
      <LineagePicker {...fakeProps<LineagePickerProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        forkAt,
        loadOlder: async () => undefined,
        openSession: () => undefined,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-lineage'))
    const first = screen.getByRole('option', { name: /第 1 轮/ })
    const second = screen.getByRole('option', { name: /第 2 轮/ })
    fireEvent.click(first)
    fireEvent.click(second)
    expect(forkAt).toHaveBeenCalledTimes(1)
    resolveFork({ kind: 'ok', childId: 'child' })
    await waitFor(() => { expect(forkAt).toHaveBeenCalledTimes(1) })
  })
})

describe('ParentChip', () => {
  it('opens the parent session', () => {
    const list = {
      ids: ['parent', 'child'],
      byId: {
        parent: {
          id: 'parent',
          title: '甲',
          displayTitle: '甲',
          running: false,
          blank: false,
          updatedAt: 1,
        },
        child: {
          id: 'child',
          title: '甲 (1)',
          displayTitle: '甲 (1)',
          parentId: 'parent',
          running: false,
          blank: false,
          updatedAt: 2,
        },
      },
    }
    const openParent = vi.fn()
    const screen = render(
      <ParentChip {...fakeProps<ParentChipProps>({
        sessionId: 'child',
        useSession: fromStore({ turnEnds: new Map() }),
        useSessions: fromStore(list),
        t,
        openParent,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-parent'))
    expect(openParent).toHaveBeenCalledWith('parent')
  })

  it('hides when this session has no parent', () => {
    const list = {
      ids: ['source'],
      byId: {
        source: {
          id: 'source',
          title: 'Roadmap',
          displayTitle: 'Roadmap',
          running: false,
          blank: false,
          updatedAt: 1,
        },
      },
    }
    const screen = render(
      <ParentChip {...fakeProps<ParentChipProps>({
        sessionId: 'source',
        useSession: fromStore({ turnEnds: new Map() }),
        useSessions: fromStore(list),
        t,
        openParent: () => undefined,
      })} />,
    )
    expect(screen.queryByTestId('session-git-parent')).toBeNull()
  })

  it('hides subagent sessions even when they have a parentId', () => {
    const list = {
      ids: ['human', 'sub'],
      byId: {
        human: {
          id: 'human',
          title: 'human',
          displayTitle: 'human',
          running: false,
          blank: false,
          updatedAt: 1,
        },
        sub: {
          id: 'sub',
          title: 'sub',
          displayTitle: 'sub',
          parentId: 'human',
          origin: 'subagent' as const,
          running: false,
          blank: false,
          updatedAt: 2,
        },
      },
    }
    const screen = render(
      <ParentChip {...fakeProps<ParentChipProps>({
        sessionId: 'sub',
        useSession: fromStore({ turnEnds: new Map() }),
        useSessions: fromStore(list),
        t,
        openParent: () => undefined,
      })} />,
    )
    expect(screen.queryByTestId('session-git-parent')).toBeNull()
  })

  it('does not open a parent that is missing from the list', () => {
    const list = {
      ids: ['child'],
      byId: {
        child: {
          id: 'child',
          title: '甲 (1)',
          displayTitle: '甲 (1)',
          parentId: 'gone',
          running: false,
          blank: false,
          updatedAt: 2,
        },
      },
    }
    const openParent = vi.fn()
    const screen = render(
      <ParentChip {...fakeProps<ParentChipProps>({
        sessionId: 'child',
        useSession: fromStore({ turnEnds: new Map() }),
        useSessions: fromStore(list),
        t,
        openParent,
      })} />,
    )
    const chip = screen.getByTestId('session-git-parent') as HTMLButtonElement
    expect(chip.disabled).toBe(true)
    expect(chip.textContent).toContain(zh['parent.missing'])
    fireEvent.click(chip)
    expect(openParent).not.toHaveBeenCalled()
  })
})

describe('TurnTailBranch', () => {
  const snapshot = { turnEnds: new Map([[1, 2], [2, 8]]) }
  const list = {
    ids: ['source'],
    byId: {
      source: {
        id: 'source',
        title: 'Roadmap',
        displayTitle: 'Roadmap',
        running: false,
        blank: false,
        updatedAt: 1,
      },
    },
  }

  it('shows refuse copy next to a historical turn button', async () => {
    const forkAt = vi.fn(async () => ({
      kind: 'refuse' as const,
      code: 'unknown-boundary' as const,
      messageKey: 'error.unknown-boundary',
    }))
    const screen = render(
      <TurnTailBranch {...fakeProps<TurnTailBranchProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        matched: { turnEndSeq: 2 },
        forkAt,
      })} />,
    )
    fireEvent.click(screen.getByTestId('session-git-turn-tail'))
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(zh['error.unknown-boundary'])
    })
  })

  it('hides on the transcript tail so the official Branch owns it', () => {
    const screen = render(
      <TurnTailBranch {...fakeProps<TurnTailBranchProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        matched: { turnEndSeq: 8 },
        forkAt: async () => ({ kind: 'ok' as const, childId: 'child' }),
      })} />,
    )
    expect(screen.queryByTestId('session-git-turn-tail')).toBeNull()
  })

  it('does not start a second turnTail fork from the same button while one is in flight', async () => {
    let resolveFork: (value: { kind: 'ok'; childId: string }) => void = () => undefined
    const forkAt = vi.fn(() => new Promise<{ kind: 'ok'; childId: string }>((resolve) => {
      resolveFork = resolve
    }))
    const screen = render(
      <TurnTailBranch {...fakeProps<TurnTailBranchProps>({
        sessionId: 'source',
        useSession: fromStore(snapshot),
        useSessions: fromStore(list),
        t,
        matched: { turnEndSeq: 2 },
        forkAt,
      })} />,
    )
    const button = screen.getByTestId('session-git-turn-tail')
    fireEvent.click(button)
    fireEvent.click(button)
    expect(forkAt).toHaveBeenCalledTimes(1)
    resolveFork({ kind: 'ok', childId: 'child' })
    await waitFor(() => { expect(forkAt).toHaveBeenCalledTimes(1) })
  })
})
