/**
 * Hard-coded side effects. Not a Config flag: a user-tunable "archive source"
 * would recreate dsh-rewind and make uninstall leftover behavior depend on
 * settings. Certainty over flexibility.
 */
export const FORK_SIDE_EFFECTS = Object.freeze({
  /** Never archive, cancel, or truncate the source. Fork is copy-on-write. */
  archiveSource: false,
  cancelSource: false,
  /** Never send a prompt on the child. The user types the next message. */
  autoPrompt: false,
  prefillComposer: false,
  /**
   * Do not pass `increaseTitle` into `ISessions.fork`.
   * Official path can throw after the child is already published (rename
   * failure), leaving the caller without a child id. We fork first (id is
   * returned), then rename best-effort.
   */
  increaseTitleOnRpc: false,
  /** After a successful fork, attempt the official `(1)` / `（n）` increment. */
  renameAfterFork: true,
} as const)

export type ForbiddenAction =
  | 'archiveSource'
  | 'cancelSource'
  | 'autoPrompt'
  | 'prefillComposer'
  | 'mergeLogs'
  | 'rewindFiles'
  | 'omitAtSeq'

export function assertAllowedAction(action: ForbiddenAction): never {
  throw new Error(`session-git refuses ${action}: not part of the stability contract`)
}

/**
 * Official client title increment (same rules as `increasedForkTitle` in
 * `@deepseek-ai/dsh-client-runtime` 0.1.0-rc.5). Copied so we can rename
 * after fork without calling the throwing combined path.
 */
export function nextForkTitle(title: string): string {
  const ascii = /^(.*?)\((\d+)\)$/u.exec(title)
  if (ascii?.[1] !== undefined && ascii[2] !== undefined) {
    return `${ascii[1]}(${BigInt(ascii[2]) + 1n})`
  }
  const fullWidth = /^(.*?)（(\d+)）$/u.exec(title)
  if (fullWidth?.[1] !== undefined && fullWidth[2] !== undefined) {
    return `${fullWidth[1]}（${BigInt(fullWidth[2]) + 1n}）`
  }
  return `${title} (1)`
}
