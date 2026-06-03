import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';
import { CircuitState } from './circuit-breaker';

function makeConfig(): ConfigService {
  return {
    get: (key: string, def?: any) => def,
  } as unknown as ConfigService;
}

function makeService(sendMail: jest.Mock): EmailService {
  const service = new EmailService(makeConfig());
  service.setTransporterForTesting({ sendMail } as any);
  // Zero-delay retries so tests run fast.
  service.setRetryOptionsForTesting({
    maxAttempts: 3,
    baseDelayMs: 0,
    sleep: async () => {},
  });
  return service;
}

const msg = { to: 'u@example.com', subject: 'Hi', html: '<p>Hi</p>' };

describe('EmailService', () => {
  it('sends successfully and returns true', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: '1' });
    const service = makeService(sendMail);

    await expect(service.send(msg)).resolves.toBe(true);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('retries on transient failure then succeeds', async () => {
    const sendMail = jest
      .fn()
      .mockRejectedValueOnce(new Error('temporary'))
      .mockResolvedValue({ messageId: '1' });
    const service = makeService(sendMail);

    await expect(service.send(msg)).resolves.toBe(true);
    expect(sendMail).toHaveBeenCalledTimes(2);
  });

  it('returns false after retries are exhausted (never throws)', async () => {
    const sendMail = jest.fn().mockRejectedValue(new Error('down'));
    const service = makeService(sendMail);

    await expect(service.send(msg)).resolves.toBe(false);
    expect(sendMail).toHaveBeenCalledTimes(3);
  });

  it('opens the circuit after 5 consecutive failed sends and stops calling the transport', async () => {
    const sendMail = jest.fn().mockRejectedValue(new Error('down'));
    const service = makeService(sendMail);

    // 5 failed sends (each exhausts its own retries) → circuit opens.
    for (let i = 0; i < 5; i++) {
      await expect(service.send(msg)).resolves.toBe(false);
    }
    expect(service.circuitBreaker.getState()).toBe(CircuitState.OPEN);

    const callsBefore = sendMail.mock.calls.length;
    // Next send is short-circuited — transport not invoked.
    await expect(service.send(msg)).resolves.toBe(false);
    expect(sendMail.mock.calls.length).toBe(callsBefore);
  });
});
