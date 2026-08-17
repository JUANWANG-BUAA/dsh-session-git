import type { LogEvent } from './types.ts'

/**
 * Replica of DeepSeek Harness 0.1.0-rc.5 `session.fork` boundary selection
 * in `packages/host/apiproxy/src/api-proxy.ts`.
 *
 * Locked here so a silent host retarget (omit atSeq / atSeq past the log end
 * → last completed turn) is visible to our preflight and cannot leak into
 * a user-facing "fork this historical turn" action.
 *
 * If these tests fail after a harness upgrade, the host semantics changed:
 * stop shipping until this replica is updated and re-reviewed.
 */
export type HostBoundary =
  | { kind: 'cut'; turnEndSeq: number }
  | { kind: 'unavailable' }
  | { kind: 'retargeted-to-latest'; turnEndSeq: number }

export function resolveHostForkBoundary(
  events: readonly LogEvent[],
  atSeq: number | undefined,
): HostBoundary {
  const lastSeq = events.at(-1)?.seq ?? -1
  const anchoredBoundary = atSeq === undefined
    ? undefined
    : events.find(event => event.type === 'turn/end' && event.seq >= atSeq)
  const usedLatestShortcut = atSeq === undefined || atSeq > lastSeq
  const boundary = anchoredBoundary
    ?? (usedLatestShortcut
      ? events.findLast(event => event.type === 'turn/end')
      : undefined)
  if (boundary === undefined) return { kind: 'unavailable' }
  if (usedLatestShortcut && anchoredBoundary === undefined) {
    return { kind: 'retargeted-to-latest', turnEndSeq: boundary.seq }
  }
  return { kind: 'cut', turnEndSeq: boundary.seq }
}
