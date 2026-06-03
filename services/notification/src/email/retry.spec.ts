import { backoffDelays, retryWithBackoff } from './retry';

describe('retryWithBackoff', () => {
  const noSleep = async () => {};

  it('returns immediately on first success without retrying', async () => {
    const fn = jest.fn().mockResolvedValue('ok');
    await expect(
      retryWithBackoff(fn, { maxAttempts: 3, sleep: noSleep }),
    ).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on failure and succeeds within the attempt budget', async () => {
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('1'))
      .mockRejectedValueOnce(new Error('2'))
      .mockResolvedValue('ok');
    await expect(
      retryWithBackoff(fn, { maxAttempts: 3, sleep: noSleep }),
    ).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('throws the last error after exhausting all attempts', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('always'));
    await expect(
      retryWithBackoff(fn, { maxAttempts: 3, sleep: noSleep }),
    ).rejects.toThrow('always');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('uses exponential backoff delays of 1s, 2s, 4s', async () => {
    const slept: number[] = [];
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('1'))
      .mockRejectedValueOnce(new Error('2'))
      .mockRejectedValueOnce(new Error('3'))
      .mockResolvedValue('ok');

    await retryWithBackoff(fn, {
      maxAttempts: 4,
      baseDelayMs: 1000,
      sleep: async (ms) => {
        slept.push(ms);
      },
    });

    expect(slept).toEqual([1000, 2000, 4000]);
  });

  it('backoffDelays(3) returns [1000, 2000]', () => {
    expect(backoffDelays(3, 1000)).toEqual([1000, 2000]);
  });
});
