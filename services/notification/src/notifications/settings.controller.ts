import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { NotificationSetting } from './entities/notification-setting.entity';

type AuthUser = { id: string; email: string; role: string };

@Controller('notifications/settings')
@UseGuards(JwtAuthGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  /** GET /notifications/settings — current user's notification preferences. */
  @Get()
  get(@CurrentUser() user: AuthUser): Promise<NotificationSetting> {
    return this.settingsService.getSettings(user.id);
  }

  /** PUT /notifications/settings — update which notification types to receive. */
  @Put()
  update(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateSettingsDto,
  ): Promise<NotificationSetting> {
    return this.settingsService.updateSettings(user.id, dto);
  }
}
