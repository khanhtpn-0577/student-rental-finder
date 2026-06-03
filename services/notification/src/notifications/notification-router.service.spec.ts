import { NotificationRouterService } from './notification-router.service';
import { NotificationAction } from './event-policy';

function makeRouter() {
  const settingsService = { findByUser: jest.fn().mockResolvedValue(null) };
  const emailService = { send: jest.fn().mockResolvedValue(true) };
  const pusher = { pushToUser: jest.fn() };
  const userRepository = {
    findOne: jest.fn().mockResolvedValue({ id: 'u', email: 'u@example.com' }),
  };
  const listingRepository = { findOne: jest.fn() };

  const router = new NotificationRouterService(
    settingsService as any,
    emailService as any,
    pusher as any,
    userRepository as any,
    listingRepository as any,
  );
  return { router, settingsService, emailService, pusher, userRepository, listingRepository };
}

describe('NotificationRouterService', () => {
  it('appointment_confirmed → both in-app push and email to the recipient', async () => {
    const { router, pusher, emailService } = makeRouter();

    await router.handle({
      action: NotificationAction.APPOINTMENT_CONFIRMED,
      recipientId: 'student-1',
      studentId: 'student-1',
    });

    expect(pusher.pushToUser).toHaveBeenCalledTimes(1);
    expect(pusher.pushToUser).toHaveBeenCalledWith(
      'student-1',
      expect.objectContaining({ action: NotificationAction.APPOINTMENT_CONFIRMED }),
    );
    expect(emailService.send).toHaveBeenCalledTimes(1);
  });

  it('appointment_new → in-app only, no email', async () => {
    const { router, pusher, emailService } = makeRouter();

    await router.handle({
      action: NotificationAction.APPOINTMENT_NEW,
      landlordId: 'landlord-1',
    });

    expect(pusher.pushToUser).toHaveBeenCalledWith(
      'landlord-1',
      expect.any(Object),
    );
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it('skips delivery entirely when the recipient opted out', async () => {
    const { router, settingsService, pusher, emailService } = makeRouter();
    settingsService.findByUser.mockResolvedValue({ appointment_updates: false });

    await router.handle({
      action: NotificationAction.APPOINTMENT_CONFIRMED,
      recipientId: 'student-1',
    });

    expect(pusher.pushToUser).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  it('appointment_reminder fans out to both student and landlord', async () => {
    const { router, pusher, listingRepository } = makeRouter();
    listingRepository.findOne.mockResolvedValue({
      id: 'listing-1',
      landlord_id: 'landlord-9',
    });

    await router.handle({
      action: NotificationAction.APPOINTMENT_REMINDER,
      reminderType: '24h',
      studentId: 'student-7',
      listingId: 'listing-1',
    });

    const targets = pusher.pushToUser.mock.calls.map((c) => c[0]);
    expect(targets).toEqual(
      expect.arrayContaining(['student-7', 'landlord-9']),
    );
    expect(targets).toHaveLength(2);
  });

  it('ignores unknown actions', async () => {
    const { router, pusher, emailService } = makeRouter();

    await router.handle({ action: 'not_a_real_action', recipientId: 'x' });

    expect(pusher.pushToUser).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });
});
