import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { familySessionsFromList, familyView } from '../src/policy/family-view.ts'
import type { FamilySession } from '../src/policy/types.ts'

function session(partial: FamilySession): FamilySession {
  return partial
}

describe('familyView', () => {
  it('does not draw a single-node fake graph for a never-forked session', () => {
    assert.deepEqual(familyView([
      session({ id: 'root', title: 'root', running: false, updatedAt: 1 }),
    ], 'root'), { kind: 'empty' })
  })

  it('hides the current subagent session', () => {
    assert.deepEqual(familyView([
      session({
        id: 'sub', origin: 'subagent', title: 'sub', running: false, updatedAt: 1,
      }),
    ], 'sub'), { kind: 'hidden' })
  })

  it('shows a tree once there is a parent or a child', () => {
    const view = familyView([
      session({ id: 'root', title: 'root', running: false, updatedAt: 1 }),
      session({ id: 'child', parentId: 'root', title: 'child', running: false, updatedAt: 2 }),
    ], 'child')
    assert.equal(view.kind, 'tree')
    if (view.kind === 'tree') {
      assert.equal(view.tree.rootId, 'root')
      assert.deepEqual(view.tree.children.get('root'), ['child'])
    }
  })

  it('still shows a tree when the parent is archived (missing placeholder)', () => {
    const view = familyView([
      session({ id: 'child', parentId: 'gone', title: 'child', running: false, updatedAt: 2 }),
    ], 'child')
    assert.equal(view.kind, 'tree')
    if (view.kind === 'tree') {
      assert.equal(view.tree.nodes.get('gone')?.kind, 'missing')
    }
  })
})

describe('familySessionsFromList', () => {
  it('maps sidebar rows without inventing history RPCs', () => {
    const sessions = familySessionsFromList({
      ids: ['a', 'b'],
      byId: {
        a: {
          id: 'a', displayTitle: '甲', running: false, blank: false, updatedAt: 1,
        },
        b: {
          id: 'b',
          title: 'ignored',
          displayTitle: '乙',
          parentId: 'a',
          running: true,
          blank: true,
          updatedAt: 2,
        },
      },
    })
    assert.deepEqual(sessions, [
      { id: 'a', title: '甲', running: false, updatedAt: 1 },
      {
        id: 'b', parentId: 'a', title: '乙', running: true, blank: true, updatedAt: 2,
      },
    ])
  })

  it('skips ids that are missing from byId', () => {
    assert.deepEqual(familySessionsFromList({ ids: ['ghost'], byId: {} }), [])
  })
})
