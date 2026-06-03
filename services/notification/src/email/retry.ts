/**
 * Retry an async operation with exponential backoff.
 *
 * Default schedule (maxAttempts = 3): the operation is attempted up to 3 times,
 * sleeping 1s, then 2s, then 4s between attempts (delays = baseDelayMs * 2^n).
 * The last error is rethrown if every attempt fails.
 */
export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  /** Injectable sleep for testing. Defaults to a real timer. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const sleep = options.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isLastAttempt = attempt === maxAttempts - 1;
      if (isLastAttempt) break;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw lastError;
}

/** Returns the backoff delays used for a given config (for documentation/tests). */
export function backoffDelays(maxAttempts = 3, baseDelayMs = 1000): number[] {
  const delays: number[] = [];
  for (let attempt = 0; attempt < maxAttempts - 1; attempt++) {
    delays.push(baseDelayMs * 2 ** attempt);
  }
  return delays;
}
