/**
 * `conversation.chat.turnTail` is a chain: the first non-null `select` wins
 * the whole hole. Ranking uses ascending `priority` (default 0), not list
 * `order`. Official produced-files (`ui-deliverables`) sits at 0. A higher
 * number means we only mount when that row declines — otherwise this plugin
 * would replace the files chip with a branch button, or with nothing on the
 * transcript tail (the component returns null there).
 */
export const TURN_TAIL_CHAIN_PRIORITY = 50

/**
 * Official chat Branch is enabled only on the finalized assistant at the
 * completed transcript tail (`TurnTailNodeView.branchUnavailable`).
 * Historical turn-tail buttons must not render on that same tail.
 */
export function officialOwnsTranscriptTail(args: {
  entry: 'picker' | 'turnTail'
  selectedIsTranscriptTail: boolean
}): boolean {
  return args.entry === 'turnTail' && args.selectedIsTranscriptTail
}

/**
 * turnTail `select`: skip the last completed turn so the official control
 * remains the only Branch on that row.
 */
export function selectHistoricalTurnTail(args: {
  turnEndSeq: number
  latestCompletedTurnEndSeq: number | undefined
}): boolean {
  if (args.latestCompletedTurnEndSeq === undefined) return false
  return args.turnEndSeq !== args.latestCompletedTurnEndSeq
}
