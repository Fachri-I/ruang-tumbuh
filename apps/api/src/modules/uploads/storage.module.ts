import { S3Client } from "@aws-sdk/client-s3";
import { Module } from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import {
  S3_CLIENT,
  S3_PRESIGN_CLIENT,
  StorageService,
  type S3ClientLike,
} from "./storage.service.js";

/**
 * Membuat klien S3 untuk operasi internal (HEAD, GET, DELETE, LIST).
 * Menggunakan endpoint internal (mis. `http://s3:4566` di Docker).
 */
export function createS3Client(config: AppConfig): S3ClientLike | null {
  if (
    !config.s3Endpoint ||
    !config.s3AccessKeyId ||
    !config.s3SecretAccessKey
  ) {
    return null;
  }

  return new S3Client({
    region: config.s3Region,
    endpoint: config.s3Endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.s3AccessKeyId,
      secretAccessKey: config.s3SecretAccessKey,
    },
  });
}

/**
 * Membuat klien S3 khusus untuk *presigning* (generate presigned URL).
 * Menggunakan endpoint publik (mis. `http://localhost:4566`) agar URL
 * yang dihasilkan bisa diakses browser dari luar Docker network.
 * Fallback ke `s3Endpoint` bila `s3PresignEndpoint` tidak diset.
 */
export function createS3PresignClient(config: AppConfig): S3ClientLike | null {
  const endpoint = config.s3PresignEndpoint ?? config.s3Endpoint;
  if (
    !endpoint ||
    !config.s3AccessKeyId ||
    !config.s3SecretAccessKey
  ) {
    return null;
  }

  return new S3Client({
    region: config.s3Region,
    endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.s3AccessKeyId,
      secretAccessKey: config.s3SecretAccessKey,
    },
  });
}

@Module({
  providers: [
    {
      provide: S3_CLIENT,
      useFactory: (config: AppConfig) => createS3Client(config),
      inject: [APP_CONFIG],
    },
    {
      provide: S3_PRESIGN_CLIENT,
      useFactory: (config: AppConfig) => createS3PresignClient(config),
      inject: [APP_CONFIG],
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
