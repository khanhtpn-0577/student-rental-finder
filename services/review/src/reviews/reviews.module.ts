import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { S3Client } from '@aws-sdk/client-s3';
import { Review } from './entities/review.entity';
import { ReviewReply } from './entities/review-reply.entity';
import { ReviewReport } from './entities/review-report.entity';
import { ReviewMedia } from './entities/review-media.entity';
import { Appointment } from './entities/appointment.entity';
import { Listing } from './entities/listing.entity';
import { ReviewsService, APPOINTMENT_REPOSITORY } from './reviews.service';
import { ReviewsController, S3_CLIENT } from './reviews.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Review,
      ReviewReply,
      ReviewReport,
      ReviewMedia,
      Appointment,
      Listing,
    ]),
    AuthModule,
  ],
  controllers: [ReviewsController],
  providers: [
    ReviewsService,
    // Provide the APPOINTMENT_REPOSITORY token using the shared DataSource
    {
      provide: APPOINTMENT_REPOSITORY,
      useFactory: (dataSource: DataSource) =>
        dataSource.getRepository(Appointment),
      inject: [DataSource],
    },
    // Provide the S3 client for MinIO uploads
    {
      provide: S3_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): S3Client => {
        const endpoint = configService.get<string>('MINIO_ENDPOINT', 'localhost');
        const port = configService.get<number>('MINIO_PORT', 9000);
        const useSSL = configService.get<string>('MINIO_USE_SSL') === 'true';
        const protocol = useSSL ? 'https' : 'http';

        return new S3Client({
          endpoint: `${protocol}://${endpoint}:${port}`,
          region: 'us-east-1',
          credentials: {
            accessKeyId: configService.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
            secretAccessKey: configService.get<string>('MINIO_SECRET_KEY', 'minioadmin'),
          },
          forcePathStyle: true,
        });
      },
    },
  ],
  exports: [ReviewsService],
})
export class ReviewsModule {}
