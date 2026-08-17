import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickerTurnsFromWindow } from '../src/policy/picker-turns.ts'

describe('pickerTurnsFromWindow', () => {
  it('orders by turn number and marks only the last row as latest', () => {
    const turnEnds = new Map<number, number>([[2, 20], [1, 8]])
    const rows = pickerTurnsFromWindow({ turnEnds })
    assert.deepEqual(rows.map(row => [row.turn, row.turnEndSeq, row.isLatest]), [
      [1, 8, false],
      [2, 20, true],
    ])
  })

  it('attaches the last user preview that sits strictly before that turn/end', () => {
    const turnEnds = new Map<number, number>([[1, 5], [2, 12]])
    const nodes = [
      { kind: 'user', seq: 1, content: [{ type: 'text', text: '第一轮' }] },
      { kind: 'assistant', seq: 3, content: [] },
      { kind: 'user', seq: 7, content: [{ type: 'text', text: '第二轮要改方向' }] },
    ]
    const rows = pickerTurnsFromWindow({ turnEnds, nodes })
    assert.equal(rows[0]?.preview, '第一轮')
    assert.equal(rows[1]?.preview, '第二轮要改方向')
    assert.equal(rows[0]?.isLatest, false)
    assert.equal(rows[1]?.isLatest, true)
  })

  it('drops non-integer or non-positive turn numbers', () => {
    const turnEnds = new Map<number, number>([[0, 2], [1.5, 4], [1, 8]])
    const rows = pickerTurnsFromWindow({ turnEnds })
    assert.deepEqual(rows.map(row => row.turn), [1])
  })

  it('does not invent an open turn: only keys already in turnEnds are listed', () => {
    const turnEnds = new Map<number, number>([[1, 8], [2, 20]])
    const rows = pickerTurnsFromWindow({ turnEnds })
    assert.deepEqual(rows.map(row => row.turn), [1, 2])
    assert.equal(rows.some(row => row.turn === 3), false)
  })

  it('keeps markup in the preview as plain text and truncates it', () => {
    const payload = '<img src=x onerror=alert(1)>'.repeat(8)
    const rows = pickerTurnsFromWindow({
      turnEnds: new Map([[1, 5]]),
      nodes: [{ kind: 'user', seq: 1, content: [{ type: 'text', text: payload }] }],
    })
    assert.equal(rows[0]?.preview.includes('<img'), true)
    assert.equal(rows[0]?.preview.includes('onerror'), true)
    assert.ok((rows[0]?.preview.length ?? 0) <= 48)
  })
})
