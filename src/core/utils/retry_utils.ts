/**
 * retry_utils.ts
 * Shared cold-start and transient network retry helpers for idempotent API reads.
 */

export async function withColdStartRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 1500
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err: any) {
      lastError = err;
      const code = err?.code;
      const status = err?.statusCode ?? err?.status;
      const isRetryable =
        code === 'timeout' ||
        code === 'network_error' ||
        status === 408 ||
        status === 502 ||
        status === 503 ||
        status === 504;

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }

      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * (attempt + 1))
      );
    }
  }
  throw lastError;
}
