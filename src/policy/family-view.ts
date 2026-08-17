import { buildFamilyTree } from './family-tree.ts'
import type { FamilySession, FamilyTree } from './types.ts'

export type FamilyView =
  | { kind: 'hidden' }
  | { kind: 'empty' }
  | { kind: 'tree'; tree: FamilyTree }

/**
 * Product view of a family tree. A never-forked session is `empty` so the
 * popover does not draw a single-node fake Git graph. Subagent current
 * sessions are `hidden` (this plugin is not the subagent catalog).
 */
export function familyView(
  sessions: readonly FamilySession[],
  currentId: string,
): FamilyView {
  const built = buildFamilyTree(sessions, currentId)
  if ('kind' in built) {
    if (built.kind === 'current-is-subagent') return { kind: 'hidden' }
    return { kind: 'empty' }
  }
  if (built.nodes.size === 1) return { kind: 'empty' }
  return { kind: 'tree', tree: built }
}

/** Sidebar list rows → family-tree input. Does not call `session.history`. */
export function familySessionsFromList(list: {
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
}): FamilySession[] {
  const sessions: FamilySession[] = []
  for (const id of list.ids) {
    const row = list.byId[id]
    if (row === undefined) continue
    sessions.push({
      id: row.id,
      title: row.displayTitle ?? row.title ?? row.id,
      running: row.running,
      updatedAt: row.updatedAt,
      ...(row.parentId === undefined ? {} : { parentId: row.parentId }),
      ...(row.origin === 'subagent' ? { origin: 'subagent' as const } : {}),
      ...(row.blank ? { blank: true } : {}),
    })
  }
  return sessions
}
