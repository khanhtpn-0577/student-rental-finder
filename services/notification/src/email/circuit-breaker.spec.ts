import {
  CircuitBreaker,
  CircuitOpenError,
  CircuitState,
} from './circuit-breaker';

describe('CircuitBreaker', () => {
  const fail = () => Promise.reject(new Error('boom'));
  const ok = () => Promise.resolve('ok');

  it('stays closed and passes results through on success', async () => {
    const cb = new CircuitBreaker({ failureThreshold: 5 });
    await expect(cb.execute(ok)).resolves.toBe('ok');
    expect(cb.getState()).toBe(CircuitState.CLOSED);
  });

  it('opens after exactly 5 consecutive failures', async () => {
    const cb = new CircuitBreaker({ failureThreshold: 5 });

    for (let i = 0; i < 4; i++) {
      await expect(cb.execute(fail)).rejects.toThrow('boom');
      expect(cb.getState()).toBe(CircuitState.CLOSED);
    }

    // 5th failure trips the breaker
    await expect(cb.execute(fail)).rejects.toThrow('boom');
    expect(cb.getState()).toBe(CircuitState.OPEN);
  });

  it('short-circuits calls while open (does not invoke fn)', async () => {
    const cb = new CircuitBreaker({ failureThreshold: 5, resetTimeoutMs: 30000 });
    for (let i = 0; i < 5; i++) {
      await expect(cb.execute(fail)).rejects.toThrow();
    }
    expect(cb.getState()).toBe(CircuitState.OPEN);

    const probe = jest.fn(ok);
    await expect(cb.execute(probe)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(probe).not.toHaveBeenCalled();
  });

  it('half-opens after the cooldown and closes on a successful probe', async () => {
    let clock = 1_000_000;
    const cb = new CircuitBreaker({
      failureThreshold: 5,
      resetTimeoutMs: 30000,
      now: () => clock,
    });
    for (let i = 0; i < 5; i++) {
      await expect(cb.execute(fail)).rejects.toThrow();
    }
    expect(cb.getState()).toBe(CircuitState.OPEN);

    // Advance past the cooldown — next call is a probe and succeeds.
    clock += 30001;
    await expect(cb.execute(ok)).resolves.toBe('ok');
    expect(cb.getState()).toBe(CircuitState.CLOSED);
    expect(cb.getConsecutiveFailures()).toBe(0);
  });

  it('re-opens if the half-open probe fails', async () => {
    let clock = 0;
    const cb = new CircuitBreaker({
      failureThreshold: 5,
      resetTimeoutMs: 1000,
      now: () => clock,
    });
    for (let i = 0; i < 5; i++) {
      await expect(cb.execute(fail)).rejects.toThrow();
    }
    clock += 1001;
    await expect(cb.execute(fail)).rejects.toThrow('boom');
    expect(cb.getState()).toBe(CircuitState.OPEN);
  });
});
