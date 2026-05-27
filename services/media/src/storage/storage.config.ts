/**
 * MinIO / S3-compatible storage configuration.
 * Reads connection settings from environment variables.
 */
export interface StorageConfig {
  endpoint: string;
  port: number;
  accessKey: string;
  secretKey: string;
  bucket: string;
  region: string;
  useSSL: boolean;
}

export const STORAGE_CONFIG = 'STORAGE_CONFIG';
