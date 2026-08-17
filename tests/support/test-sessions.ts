/**
 * TestSessions-shaped double for the stability port.
 *
 * The published `@deepseek-ai/dsh-client-test-runtime` is a harness workspace
 * package (unpublished peers, SlotTestRuntime, jsdom bench). This double
 * implements the same `fork` / `open` call log so specs can assert `atSeq`
 * and the follow-up `open` without pulling that bench.
 */
export class TestSessions {
  readonly calls: { method: 'fork' | 'open' | 'rename' | 'loadOlder'; args: unknown[] }[] = []

  /**
   * Recorded fork stub. Returns a distinct child id so `open` assertions
   * cannot accidentally pass against the source session.
   */
  fork(opts: { sessionId: string; atSeq?: number; increaseTitle?: boolean }): Promise<string> {
    this.calls.push({ method: 'fork', args: [opts] })
    return Promise.resolve('child')
  }

  open(id: string): void {
    this.calls.push({ method: 'open', args: [id] })
  }

  binding(id: string): {
    session: {
      rename: (title: string) => Promise<{ ok: true } | { ok: false; error: { code: string; message: string } }>
      loadOlder: () => Promise<void>
    }
  } {
    return {
      session: {
        rename: async (title: string) => {
          this.calls.push({ method: 'rename', args: [id, title] })
          return { ok: true }
        },
        loadOlder: async () => {
          this.calls.push({ method: 'loadOlder', args: [id] })
        },
      },
    }
  }
}
