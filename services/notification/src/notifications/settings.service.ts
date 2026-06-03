import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationSetting } from './entities/notification-setting.entity';
import { UpdateSettingsDto } from './dto/update-settings.dto';

/** The defaults applied when a user has no explicit settings row. */
export const DEFAULT_SETTINGS = {
  listing_approved: true,
  listing_expiry: true,
  appointment_updates: true,
  favorite_status_change: true,
};

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(NotificationSetting)
    private readonly settingsRepository: Repository<NotificationSetting>,
  ) {}

  /** Returns the user's settings row, or the defaults if none exists yet. */
  async getSettings(userId: string): Promise<NotificationSetting> {
    const existing = await this.settingsRepository.findOne({
      where: { user_id: userId },
    });
    if (existing) return existing;

    // Return a transient object reflecting the defaults (not persisted).
    return this.settingsRepository.create({
      user_id: userId,
      ...DEFAULT_SETTINGS,
    });
  }

  /** Returns the persisted settings row or null (used by the send gate). */
  findByUser(userId: string): Promise<NotificationSetting | null> {
    return this.settingsRepository.findOne({ where: { user_id: userId } });
  }

  /** Upsert the user's preferences with the supplied partial values. */
  async updateSettings(
    userId: string,
    dto: UpdateSettingsDto,
  ): Promise<NotificationSetting> {
    let setting = await this.settingsRepository.findOne({
      where: { user_id: userId },
    });

    if (!setting) {
      setting = this.settingsRepository.create({
        user_id: userId,
        ...DEFAULT_SETTINGS,
      });
    }

    for (const key of Object.keys(dto) as (keyof UpdateSettingsDto)[]) {
      if (dto[key] !== undefined) {
        (setting as any)[key] = dto[key];
      }
    }

    return this.settingsRepository.save(setting);
  }
}
