import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { JwtModule } from '@nestjs/jwt';
import { NotificationSetting } from './entities/notification-setting.entity';
import { DeviceToken } from './entities/device-token.entity';
import { User } from './entities/user.entity';
import { Listing } from './entities/listing.entity';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { EmailService } from '../email/email.service';
import { NotificationRouterService } from './notification-router.service';
import { NotificationsConsumer } from './notifications.consumer';
import { NotificationsGateway } from './notifications.gateway';
import { REALTIME_PUSHER } from './realtime-pusher';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationSetting, DeviceToken, User, Listing]),
    BullModule.registerQueue({ name: 'notifications' }),
    JwtModule.register({}),
    AuthModule,
  ],
  controllers: [SettingsController],
  providers: [
    SettingsService,
    EmailService,
    NotificationRouterService,
    NotificationsConsumer,
    NotificationsGateway,
    { provide: REALTIME_PUSHER, useExisting: NotificationsGateway },
  ],
  exports: [SettingsService],
})
export class NotificationsModule {}
