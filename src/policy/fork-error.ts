import type { ClassifiedForkFailure, ForkFailureCode } from './types.ts'

function failure(
  code: ForkFailureCode,
  retryable: boolean,
  childMayExist: boolean,
): ClassifiedForkFailure {
  return {
    code,
    retryable,
    childMayExist,
    messageKey: `error.${code}`,
  }
}

function readCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  if ('code' in error && typeof error.code === 'string') return error.code
  if (
    'rpcError' in error
    && typeof error.rpcError === 'object'
    && error.rpcError !== null
    && 'code' in error.rpcError
    && typeof error.rpcError.code === 'string'
  ) {
    return error.rpcError.code
  }
  return undefined
}

function readMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

/**
 * Map host / client fork failures to a closed UI union.
 * Never returns "swallow": every path has a message key.
 */
export function classifyForkFailure(error: unknown): ClassifiedForkFailure {
  const code = readCode(error)
  const message = readMessage(error)

  if (code === 'fork-unavailable') return failure('fork-unavailable', false, false)
  if (code === 'session-not-found') return failure('session-not-found', false, false)
  if (code === 'workspace-attach-failed') {
    return failure('workspace-attach-failed', true, true)
  }
  if (code === 'title-invalid' || message.includes('fork child rename failed')) {
    return failure('title-invalid', true, true)
  }
  if (code === 'internal') return failure('internal', true, false)
  return failure('unknown', true, false)
}
