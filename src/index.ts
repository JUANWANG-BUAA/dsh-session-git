/**
 * Host half. Empty apply: the plugin exists so the Loader and
 * `dsh.client` scan can see the package. All behavior is browser-side.
 * Named exports only — a default export would drop `inject` in Cordis.
 *
 * `Config` is a Schemastery schema (load-time validation). The web boot
 * currently creates client entries as `loader.create({ name })` without
 * forwarding yaml, so the browser half still normalizes the same shape
 * (defaults keep `turnTail` on).
 */
import Schema from '@deepseek-ai/schemastery'

export const name = 'session-git'

export interface Config {
  /** When false, the browser half skips the historical turnTail button. */
  turnTail?: boolean
  /**
   * Accepted then ignored: the child composer is never prefilled.
   * Kept so a yaml `true` fails closed instead of throwing.
   */
  prefillComposer?: boolean
}

export const Config: Schema<Config> = Schema.object({
  turnTail: Schema.boolean().default(true)
    .description('When false, do not register the historical turnTail button. The header picker remains.'),
  prefillComposer: Schema.boolean().default(false)
    .description('Reserved. The stability contract never prefills or prompts the child; true is accepted then ignored.'),
})

export function apply(): void {}
