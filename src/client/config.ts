/** Browser-plugin options. Defaults keep both fork entries on. */
export interface Config {
  /**
   * When false, do not register the historical `turnTail` button.
   * The header picker remains. Default true.
   */
  turnTail?: boolean
  /**
   * Reserved. The stability contract never prefills or prompts the child.
   * `true` is accepted then ignored (same as official fork).
   */
  prefillComposer?: boolean
}

export interface ResolvedConfig {
  turnTail: boolean
  /** Always false. Fork does not replay the cut's user message. */
  prefillComposer: false
}

/** Normalize plugin config. Unknown / omitted fields use product defaults. */
export function resolveConfig(config: Config | undefined): ResolvedConfig {
  return {
    turnTail: config?.turnTail !== false,
    prefillComposer: false,
  }
}
