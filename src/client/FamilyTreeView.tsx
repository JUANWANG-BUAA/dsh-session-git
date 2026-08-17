import type { ReactNode } from 'react'
import type { FamilyNode, FamilyTree } from '../policy/types.ts'
import type { SessionGitKey } from './locales.ts'
import css from './FamilyTreeView.module.css'

export interface FamilyTreeViewProps {
  tree: FamilyTree
  t: (key: SessionGitKey) => string
  onOpen: (id: string) => void
}

function kindLabel(node: FamilyNode, t: FamilyTreeViewProps['t']): string | null {
  if (node.kind === 'missing') return t('family.missing')
  if (node.kind === 'filtered-subagent') return t('family.filtered-subagent')
  if (node.kind === 'cycle') return t('family.cycle')
  return null
}

function TreeRows({
  tree,
  id,
  depth,
  t,
  onOpen,
}: {
  tree: FamilyTree
  id: string
  depth: number
  t: FamilyTreeViewProps['t']
  onOpen: (id: string) => void
}): ReactNode {
  const node = tree.nodes.get(id)
  if (node === undefined) return null
  const current = id === tree.currentId
  const clickable = node.kind === 'session'
  const extra = kindLabel(node, t)
  const kids = tree.children.get(id) ?? []
  const bits: string[] = []
  if (node.running) bits.push(t('family.running'))
  if (node.blank === true) bits.push(t('family.blank'))
  if (extra !== null) bits.push(extra)
  if (node.updatedAt > 0) bits.push(new Date(node.updatedAt).toLocaleString())
  return (
    <>
      <button
        type="button"
        role="treeitem"
        className={current ? `${css.node} ${css.current}` : css.node}
        style={{ paddingLeft: 8 + depth * 16 }}
        disabled={!clickable}
        aria-current={current ? 'true' : undefined}
        aria-selected={current}
        data-kind={node.kind}
        data-testid={current ? 'session-git-tree-current' : `session-git-tree-${id}`}
        onClick={() => {
          if (clickable) onOpen(id)
        }}
      >
        <span className={css.title}>{node.title}</span>
        {bits.length === 0 ? null : <span className={css.meta}>{bits.join(' · ')}</span>}
      </button>
      {kids.map(childId => (
        <TreeRows
          key={childId}
          tree={tree}
          id={childId}
          depth={depth + 1}
          t={t}
          onOpen={onOpen}
        />
      ))}
    </>
  )
}

/** Indent tree of one fork family. Does not fetch session logs. */
export function FamilyTreeView({ tree, t, onOpen }: FamilyTreeViewProps): ReactNode {
  return (
    <div className={css.tree} role="tree" aria-label={t('family.label')} data-testid="session-git-family-tree">
      <TreeRows tree={tree} id={tree.rootId} depth={0} t={t} onOpen={onOpen} />
    </div>
  )
}
