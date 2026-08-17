import type { CompletedTurn } from './types.ts'

/** Duck-typed user row from `ConversationSnapshot.nodes`. */
export interface PickerUserNode {
  kind: string
  seq: number
  content?: readonly { type?: string; text?: string }[]
}

export interface PickerTurn extends CompletedTurn {
  preview: string
  endedAt?: number
  isLatest: boolean
}

function blocksText(content: PickerUserNode['content']): string {
  if (content === undefined) return ''
  const parts: string[] = []
  for (const block of content) {
    if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
      parts.push(block.text.trim())
    }
  }
  return parts.join(' ').replace(/\s+/gu, ' ').trim()
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 1))}…`
}

function previewInRange(
  nodes: readonly PickerUserNode[],
  afterSeq: number,
  beforeSeq: number,
): string {
  let preview = ''
  for (const node of nodes) {
    if (node.kind !== 'user') continue
    if (node.seq <= afterSeq || node.seq >= beforeSeq) continue
    const text = blocksText(node.content)
    if (text !== '') preview = text
  }
  return truncate(preview, 48)
}

/**
 * Build picker rows from the in-window `turnEnds` map.
 * `turnEndSeq` is what we later send as `atSeq`. Preview is display-only.
 */
export function pickerTurnsFromWindow(input: {
  turnEnds: ReadonlyMap<number, number>
  turnTimings?: ReadonlyMap<number, { readonly startTime: number; readonly endTime?: number }>
  nodes?: readonly PickerUserNode[]
}): PickerTurn[] {
  const ordered = [...input.turnEnds.entries()]
    .filter(([turn, seq]) => Number.isInteger(turn) && turn >= 1 && Number.isInteger(seq) && seq >= 0)
    .sort((left, right) => left[0] - right[0])
  const latestSeq = ordered.at(-1)?.[1]
  const nodes = input.nodes ?? []
  const rows: PickerTurn[] = []
  let previousEnd = -1
  for (const [turn, turnEndSeq] of ordered) {
    const endedAt = input.turnTimings?.get(turn)?.endTime
    rows.push({
      turn,
      turnEndSeq,
      preview: previewInRange(nodes, previousEnd, turnEndSeq),
      isLatest: turnEndSeq === latestSeq,
      ...(endedAt === undefined ? {} : { endedAt }),
    })
    previousEnd = turnEndSeq
  }
  return rows
}
