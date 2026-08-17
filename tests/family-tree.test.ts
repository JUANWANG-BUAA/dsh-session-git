import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildFamilyTree } from '../src/policy/family-tree.ts'
import type { FamilySession } from '../src/policy/types.ts'

function session(partial: FamilySession): FamilySession {
  return partial
}

describe('buildFamilyTree', () => {
  it('orders siblings by updatedAt desc then id, never object insertion order', () => {
    const tree = buildFamilyTree([
      session({ id: 'root', title: 'root', running: false, updatedAt: 1 }),
      session({ id: 'b', parentId: 'root', title: 'b', running: false, updatedAt: 10 }),
      session({ id: 'a', parentId: 'root', title: 'a', running: false, updatedAt: 10 }),
      session({ id: 'c', parentId: 'root', title: 'c', running: false, updatedAt: 20 }),
    ], 'root')
    assert.ok('children' in tree)
    assert.deepEqual(tree.children.get('root'), ['c', 'a', 'b'])
  })

  it('keeps children when the parent is archived (missing placeholder)', () => {
    const tree = buildFamilyTree([
      session({ id: 'child', parentId: 'gone', title: 'child', running: false, updatedAt: 2 }),
    ], 'child')
    assert.ok('nodes' in tree)
    assert.equal(tree.rootId, 'gone')
    assert.equal(tree.nodes.get('gone')?.kind, 'missing')
    assert.equal(tree.nodes.get('child')?.kind, 'session')
    assert.deepEqual(tree.children.get('gone'), ['child'])
  })

  it('does not rewire ordinary forks across a hidden subagent parent', () => {
    const tree = buildFamilyTree([
      session({ id: 'human', title: 'human', running: false, updatedAt: 1 }),
      session({
        id: 'sub', parentId: 'human', origin: 'subagent', title: 'sub', running: false, updatedAt: 2,
      }),
      session({ id: 'fork', parentId: 'sub', title: 'fork', running: false, updatedAt: 3 }),
    ], 'fork')
    assert.ok('nodes' in tree)
    assert.equal(tree.rootId, 'sub')
    assert.equal(tree.nodes.get('sub')?.kind, 'filtered-subagent')
    assert.equal(tree.nodes.get('fork')?.parentId, 'sub')
    assert.equal(tree.nodes.has('human'), false)
  })

  it('refuses to treat the current subagent session as a git branch', () => {
    assert.deepEqual(buildFamilyTree([
      session({
        id: 'sub', origin: 'subagent', title: 'sub', running: false, updatedAt: 1,
      }),
    ], 'sub'), { kind: 'current-is-subagent' })
  })

  it('marks a parent cycle instead of looping', () => {
    const tree = buildFamilyTree([
      session({ id: 'a', parentId: 'b', title: 'a', running: false, updatedAt: 1 }),
      session({ id: 'b', parentId: 'a', title: 'b', running: false, updatedAt: 1 }),
    ], 'a')
    assert.ok('nodes' in tree)
    assert.equal(tree.nodes.get('a')?.kind, 'cycle')
  })

  it('returns empty when current is not in the list', () => {
    assert.deepEqual(buildFamilyTree([], 'missing'), { kind: 'empty' })
  })

  it('keeps the first row when the same id appears twice', () => {
    const tree = buildFamilyTree([
      session({ id: 'root', title: 'first', running: false, updatedAt: 1 }),
      session({ id: 'root', title: 'second', running: false, updatedAt: 9 }),
    ], 'root')
    assert.ok('nodes' in tree)
    assert.equal(tree.nodes.get('root')?.title, 'first')
  })

  it('copies the blank bit onto session nodes', () => {
    const tree = buildFamilyTree([
      session({ id: 'root', title: 'root', running: false, blank: true, updatedAt: 1 }),
      session({ id: 'child', parentId: 'root', title: 'child', running: true, updatedAt: 2 }),
    ], 'child')
    assert.ok('nodes' in tree)
    assert.equal(tree.nodes.get('root')?.blank, true)
    assert.equal(tree.nodes.get('child')?.blank, undefined)
    assert.equal(tree.nodes.get('child')?.running, true)
  })
})
