import { DEFAULT_SETTINGS, SettingsService } from './settings.service';

function makeService() {
  const repo = {
    findOne: jest.fn(),
    create: jest.fn().mockImplementation((data) => ({ ...data })),
    save: jest.fn().mockImplementation(async (s) => s),
  };
  const service = new SettingsService(repo as any);
  return { service, repo };
}

describe('SettingsService', () => {
  it('returns the existing settings row when present', async () => {
    const { service, repo } = makeService();
    const existing = { user_id: 'u1', appointment_updates: false };
    repo.findOne.mockResolvedValue(existing);

    await expect(service.getSettings('u1')).resolves.toBe(existing);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('returns transient defaults (not persisted) when no row exists', async () => {
    const { service, repo } = makeService();
    repo.findOne.mockResolvedValue(null);

    const result = await service.getSettings('u2');
    expect(result).toMatchObject({ user_id: 'u2', ...DEFAULT_SETTINGS });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('creates a row with defaults then applies the partial update', async () => {
    const { service, repo } = makeService();
    repo.findOne.mockResolvedValue(null);

    const result = await service.updateSettings('u3', {
      appointment_updates: false,
    });

    expect(repo.create).toHaveBeenCalled();
    expect(repo.save).toHaveBeenCalled();
    expect(result.appointment_updates).toBe(false);
    // Untouched prefs keep their default
    expect(result.listing_approved).toBe(true);
  });

  it('updates only the supplied fields on an existing row', async () => {
    const { service, repo } = makeService();
    repo.findOne.mockResolvedValue({
      user_id: 'u4',
      listing_approved: true,
      listing_expiry: true,
      appointment_updates: true,
      favorite_status_change: true,
    });

    const result = await service.updateSettings('u4', {
      favorite_status_change: false,
    });

    expect(result.favorite_status_change).toBe(false);
    expect(result.appointment_updates).toBe(true);
  });
});
