import { S3Client } from "@aws-sdk/client-s3";
import { Module } from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import {
  S3_CLIENT,
  StorageService,
  type S3ClientLike,
} from "./storage.service.js";

/**
 * Klien dibuat sekali per proses. Bila kredensial storage belum diisi,
 * provider bernilai `null` dan endpoint unggah membalas `503` tanpa
 * menggagalkan boot API (endpoint lain tetap tersedia).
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
    // MinIO dan S3Mock memakai path-style, R2 juga mendukungnya.
    forcePathStyle: true,
    // AWS SDK v3 >= 3.729 menambahkan checksum CRC32 kosong ke presigned PUT;
    // itu membuat unggahan nyata ditolak karena checksum tidak cocok. Hanya
    // hitung checksum bila operasi memang mewajibkannya.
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
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
