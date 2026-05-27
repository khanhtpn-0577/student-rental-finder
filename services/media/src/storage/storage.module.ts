import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { S3ClientProvider } from './s3-client.provider';
import { StorageService } from './storage.service';

/**
 * Global StorageModule — provides the S3 client and StorageService to all
 * modules in the Media Service without needing explicit imports.
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [S3ClientProvider, StorageService],
  exports: [StorageService],
})
export class StorageModule {}
