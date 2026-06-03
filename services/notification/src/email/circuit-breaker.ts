/**
 * A minimal circuit breaker.
 *
 * - CLOSED: calls flow through normally.
 * - OPEN: after `failureThreshold` consecutive failures the circuit opens and
 *   all calls are short-circuited (rejected) until `resetTimeoutMs` elapses.
 * - HALF_OPEN: after the cooldown the next call is allowed through as a probe;
 *   success closes the circuit, failure re-opens it.
 *
 * This is intentionally dependency-free so it can be unit-tested in isolation.
 */
export enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open',
}

export class CircuitOpenError extends Error {
  constructor(message = 'Circuit breaker is open') {
    super(message);
    this.name = 'CircuitOpenError';
  }
}

export interface CircuitBreakerOptions {
  /** Consecutive failures before opening. Default 5. */
  failureThreshold?: number;
  /** Cooldown in ms before a half-open probe is allowed. Default 30s. */
  resetTimeoutMs?: number;
  /** Injectable clock for testing. Defaults to Date.now. */
  now?: () => number;
}

export class CircuitBreaker {
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly now: () => number;

  private state: CircuitState = CircuitState.CLOSED;
  private consecutiveFailures = 0;
  private openedAt = 0;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30_000;
    this.now = options.now ?? (() => Date.now());
  }

  getState(): CircuitState {
    return this.state;
  }

  getConsecutiveFailures(): number {
    return this.consecutiveFailures;
  }

  /**
   * Execute `fn` through the breaker. Throws {@link CircuitOpenError} when the
   * circuit is open and still within the cooldown window.
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (this.now() - this.openedAt < this.resetTimeoutMs) {
        throw new CircuitOpenError();
      }
      // Cooldown elapsed — allow a single probe.
      this.state = CircuitState.HALF_OPEN;
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = CircuitState.CLOSED;
  }

  private onFailure(): void {
    this.consecutiveFailures += 1;
    if (
      this.state === CircuitState.HALF_OPEN ||
      this.consecutiveFailures >= this.failureThreshold
    ) {
      this.state = CircuitState.OPEN;
      this.openedAt = this.now();
    }
  }
}
