import type { FamilyNode, FamilySession, FamilyTree } from './types.ts'

function compareSiblings(left: FamilyNode, right: FamilyNode): number {
  if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}

function isOrdinary(session: FamilySession): boolean {
  return session.origin !== 'subagent'
}

/**
 * Build a deterministic family tree for ordinary session forks.
 *
 * - Subagent-origin rows are not Git branches. They become
 *   `filtered-subagent` placeholders so edges are never silently rewritten
 *   onto a guessed grandparent.
 * - Parents absent from the list (archived / other workspace) become
 *   `missing` placeholders. The tree does not drop children.
 * - Parent walks that loop mark the repeating id as `cycle` and stop.
 * - Sibling order is updatedAt desc, id asc — never object-key order.
 */
export function buildFamilyTree(
  sessions: readonly FamilySession[],
  currentId: string,
): FamilyTree | { kind: 'empty' } | { kind: 'current-is-subagent' } {
  const byId = new Map<string, FamilySession>()
  for (const session of sessions) {
    if (!byId.has(session.id)) byId.set(session.id, session)
  }
  const current = byId.get(currentId)
  if (current === undefined) return { kind: 'empty' }
  if (!isOrdinary(current)) return { kind: 'current-is-subagent' }

  const nodes = new Map<string, FamilyNode>()

  const ensurePlaceholder = (id: string, kind: 'missing' | 'filtered-subagent' | 'cycle', parentId?: string) => {
    if (nodes.has(id)) return
    nodes.set(id, {
      id,
      kind,
      ...(parentId === undefined ? {} : { parentId }),
      title: id,
      running: false,
      updatedAt: 0,
    })
  }

  const materialize = (session: FamilySession): void => {
    if (nodes.has(session.id)) return
    nodes.set(session.id, {
      id: session.id,
      kind: 'session',
      ...(session.parentId === undefined ? {} : { parentId: session.parentId }),
      title: session.title,
      running: session.running,
      updatedAt: session.updatedAt,
      ...(session.blank === true ? { blank: true } : {}),
    })
  }

  const walkAncestors = (startId: string): string => {
    const seen = new Set<string>()
    let id: string | undefined = startId
    let root = startId
    while (id !== undefined) {
      if (seen.has(id)) {
        const existing = nodes.get(id)
        if (existing !== undefined) nodes.set(id, { ...existing, kind: 'cycle' })
        else ensurePlaceholder(id, 'cycle')
        return id
      }
      seen.add(id)
      const session = byId.get(id)
      if (session === undefined) {
        ensurePlaceholder(id, 'missing')
        root = id
        break
      }
      if (!isOrdinary(session)) {
        ensurePlaceholder(id, 'filtered-subagent')
        root = id
        break
      }
      materialize(session)
      root = id
      id = session.parentId
    }
    return root
  }

  const rootId = walkAncestors(currentId)

  const collectDescendants = (id: string, visiting: Set<string>): void => {
    if (visiting.has(id)) {
      ensurePlaceholder(id, 'cycle')
      return
    }
    visiting.add(id)
    for (const session of sessions) {
      if (session.parentId !== id) continue
      if (!isOrdinary(session)) {
        ensurePlaceholder(session.id, 'filtered-subagent', id)
        continue
      }
      materialize(session)
      collectDescendants(session.id, visiting)
    }
    visiting.delete(id)
  }

  collectDescendants(rootId, new Set())

  const children = new Map<string, string[]>()
  for (const node of nodes.values()) {
    if (node.parentId === undefined) continue
    if (!nodes.has(node.parentId)) ensurePlaceholder(node.parentId, 'missing')
    const bucket = children.get(node.parentId) ?? []
    bucket.push(node.id)
    children.set(node.parentId, bucket)
  }
  for (const [parent, ids] of children) {
    const ordered = [...ids]
      .map(id => nodes.get(id))
      .filter((node): node is FamilyNode => node !== undefined)
      .sort(compareSiblings)
      .map(node => node.id)
    children.set(parent, ordered)
  }

  return { rootId, currentId, nodes, children }
}
