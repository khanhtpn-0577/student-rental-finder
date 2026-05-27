import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (configService: ConfigService): Redis => {
        const host =
          configService.get<string>('REDIS_HOST') || 'localhost';
        const port =
          configService.get<number>('REDIS_PORT') || 6379;
        const password =
          configService.get<string>('REDIS_PASSWORD') || undefined;

        return new Redis({ host, port, password, lazyConnect: true });
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
