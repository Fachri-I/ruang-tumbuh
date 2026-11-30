import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleInit,
} from "@nestjs/common";
import type { UploadPurpose } from "@ruang-tumbuh/shared";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { matchesMagicBytes } from "./magic-bytes.js";
import {
  extensionForMime,
  objectKeyPrefix,
  UPLOAD_RULES,
  type UploadBucketKind,
} from "./upload-rules.js";

export const S3_CLIENT = Symbol("S3_CLIENT");
export const S3_PRESIGN_CLIENT = Symbol("S3_PRESIGN_CLIENT");

export type S3ClientLike = Pick<S3Client, "send">;

export interface PresignPutInput {
  bucket: UploadBucketKind;
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedUpload {
  objectKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: { "Content-Type": string };
  expiresAt: string;
}

export interface VerifyUploadInput {
  purpose: UploadPurpose;
  objectKey: string;
  organizationId: string;
  mimeType: string;
  sizeBytes: number;
  /**
   * Indeks dokumen dalam permintaan (A-21). Bila diisi, `details[].field`
   * memakai bentuk `documents.<indeks>.<nama>` agar klien dapat menandai
   * berkas yang bermasalah.
   */
  index?: number;
}

/** Berkas yang dinyatakan klien dan perlu diverifikasi ke storage. */
export interface UploadToVerify {
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignGetOptions {
  expiresInSeconds?: number;
  contentType?: string;
  filename?: string;
}

/** Objek storage hasil pemindaian `listObjects` (dipakai job pembersihan). */
export interface StoredObject {
  key: string;
  lastModified: Date | null;
  sizeBytes: number | null;
}

const VALIDATION_MESSAGE = "Validasi data permintaan gagal";
const MAGIC_BYTE_RANGE = "bytes=0-15";

function fieldError(
  field: string,
  code: string,
  message: string,
): DomainError {
  return new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    VALIDATION_MESSAGE,
    [{ field, code, message }],
  );
}

function documentField(index: number | undefined, name: string): string {
  return index === undefined ? name : `documents.${index}.${name}`;
}

export function fileNotUploaded(field = "objectKey"): DomainError {
  return fieldError(
    field,
    "FILE_NOT_UPLOADED",
    "Berkas belum diunggah atau tidak ditemukan.",
  );
}

export function fileTypeNotAllowed(field = "mimeType"): DomainError {
  return fieldError(field, "FILE_TYPE_NOT_ALLOWED", "Tipe berkas tidak diizinkan.");
}

export function fileTooLarge(field = "sizeBytes"): DomainError {
  return fieldError(field, "FILE_TOO_LARGE", "Ukuran berkas melebihi batas.");
}

function storageUnavailable(): DomainError {
  return new DomainError(
    "SERVICE_UNAVAILABLE",
    HttpStatus.SERVICE_UNAVAILABLE,
    "Layanan penyimpanan belum dikonfigurasi.",
  );
}

function isNotFound(error: unknown): boolean {
  const candidate = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };

  return (
    candidate?.name === "NotFound" ||
    candidate?.name === "NoSuchKey" ||
    candidate?.Code === "NotFound" ||
    candidate?.Code === "NoSuchKey" ||
    candidate?.$metadata?.httpStatusCode === 404
  );
}

/**
 * Satu pintu akses S3-compatible (MinIO lokal, R2 produksi). Presigned `PUT`
 * menandatangani `Content-Type` dan `Content-Length` persis (A-22, S-24),
 * sedangkan `verifyUpload` memeriksa ulang objek lewat `HEAD` dan magic bytes
 * sebelum objek boleh dirujuk (A-21, A-25, A-27).
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly presignClient: S3ClientLike | null;
  private readonly config: AppConfig;

  constructor(
    @Inject(S3_CLIENT) private readonly client: S3ClientLike | null,
    @Inject(S3_PRESIGN_CLIENT)
    presignClientOrConfig: S3ClientLike | AppConfig | null,
    @Inject(APP_CONFIG) maybeConfig?: AppConfig,
  ) {
    if (maybeConfig) {
      this.presignClient = presignClientOrConfig as S3ClientLike | null;
      this.config = maybeConfig;
    } else {
      this.presignClient = client;
      this.config = presignClientOrConfig as AppConfig;
    }
  }

  async onModuleInit(): Promise<void> {
    if (!this.client) {
      return;
    }
    try {
      await this.ensureBucketsAndCors();
    } catch (error) {
      this.logger.warn(
        `[storage_init_skipped] ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Memastikan bucket poster dan legalitas tersedia serta CORS dikonfigurasi
   * agar unggahan langsung dari peramban (browser) tidak ditolak kebijakan CORS.
   */
  async ensureBucketsAndCors(): Promise<void> {
    const client = this.client;
    if (!client) {
      return;
    }

    for (const bucket of [this.config.s3BucketPosters, this.config.s3BucketLegal]) {
      try {
        await client.send(new CreateBucketCommand({ Bucket: bucket }));
      } catch (error) {
        const message = String(error);
        if (!/BucketAlreadyOwnedByYou|BucketAlreadyExists/.test(message)) {
          this.logger.warn(`[bucket_create_warn] ${bucket}: ${message}`);
        }
      }

      try {
        await client.send(
          new PutBucketCorsCommand({
            Bucket: bucket,
            CORSConfiguration: {
              CORSRules: [
                {
                  AllowedOrigins: ["*"],
                  AllowedMethods: ["GET", "HEAD", "PUT", "POST", "DELETE"],
                  AllowedHeaders: ["*"],
                  ExposeHeaders: ["ETag", "Content-Length", "Content-Range"],
                  MaxAgeSeconds: 3000,
                },
              ],
            },
          }),
        );
      } catch (error) {
        this.logger.warn(`[bucket_cors_warn] ${bucket}: ${String(error)}`);
      }
    }
  }

  bucketName(kind: UploadBucketKind): string {
    return kind === "posters"
      ? this.config.s3BucketPosters
      : this.config.s3BucketLegal;
  }

  /** A-22: URL unggah 5 menit dengan tipe dan ukuran bertanda tangan. */
  async presignPut(input: PresignPutInput): Promise<PresignedUpload> {
    const client = this.requirePresignClient();
    const ttlSeconds = this.config.uploadUrlTtlSeconds;

    const uploadUrl = await getSignedUrl(
      client as S3Client,
      new PutObjectCommand({
        Bucket: this.bucketName(input.bucket),
        Key: input.objectKey,
        ContentType: input.mimeType,
        ContentLength: input.sizeBytes,
      }),
      { expiresIn: ttlSeconds, signableHeaders: new Set(["content-type"]) },
    );

    return {
      objectKey: input.objectKey,
      uploadUrl,
      method: "PUT",
      headers: { "Content-Type": input.mimeType },
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
  }

  /** A-40: presigned GET singkat untuk pratinjau dokumen legalitas. */
  async presignGet(
    objectKey: string,
    options: PresignGetOptions = {},
  ): Promise<string> {
    const client = this.requirePresignClient();
    const filename = options.filename?.replace(/[\r\n"]/g, "").trim();
    const command = new GetObjectCommand({
      Bucket: this.config.s3BucketLegal,
      Key: objectKey,
      ResponseContentType: options.contentType,
      ResponseContentDisposition: filename
        ? `inline; filename="${filename}"`
        : "inline",
    });

    return getSignedUrl(client as S3Client, command, {
      expiresIn: options.expiresInSeconds ?? 120,
    });
  }

  /**
   * A-21/A-25/A-27: klien tidak dipercaya. Urutan pemeriksaan mengikuti
   * BACKEND 9.3: prefix key, `HEAD`, lalu 16 byte pertama untuk magic bytes.
   */
  async verifyUpload(input: VerifyUploadInput): Promise<void> {
    const rule = UPLOAD_RULES[input.purpose];
    const objectKeyField = documentField(input.index, "objectKey");
    const mimeTypeField = documentField(input.index, "mimeType");
    const sizeBytesField = documentField(input.index, "sizeBytes");

    if (!input.objectKey.startsWith(objectKeyPrefix(input.purpose, input.organizationId))) {
      throw fileNotUploaded(objectKeyField);
    }

    if (!rule.mimeTypes.includes(input.mimeType)) {
      throw fileTypeNotAllowed(mimeTypeField);
    }

    if (input.sizeBytes <= 0 || input.sizeBytes > rule.maxBytes) {
      throw fileTooLarge(sizeBytesField);
    }

    const client = this.requireClient();
    const bucket = this.bucketName(rule.bucket);

    const head = await this.headObject(client, bucket, input.objectKey);
    if (!head) {
      throw fileNotUploaded(objectKeyField);
    }

    if (head.contentLength !== input.sizeBytes) {
      throw fileTooLarge(sizeBytesField);
    }

    if (
      !head.contentType ||
      head.contentType.split(";")[0]?.trim().toLowerCase() !==
        input.mimeType.toLowerCase()
    ) {
      throw fileTypeNotAllowed(mimeTypeField);
    }

    const bytes = await this.readFirstBytes(client, bucket, input.objectKey);
    if (!matchesMagicBytes(input.mimeType, bytes)) {
      await this.deleteObject(rule.bucket, input.objectKey);
      throw fileTypeNotAllowed(mimeTypeField);
    }
  }

  /**
   * A-25/A-27: poster tidak membawa MIME/ukuran dari klien, jadi nilai itu
   * dibaca dari `HEAD` objek. Key wajib berawalan folder organisasi pemanggil
   * (cegah IDOR), ukuran ≤ 2 MB, dan 16 byte pertama harus cocok dengan MIME
   * yang dilaporkan storage (BACKEND 9.3).
   */
  async assertPosterKey(
    organizationId: string,
    objectKey: string | null | undefined,
  ): Promise<void> {
    if (!objectKey) {
      return;
    }

    const field = "posterKey";
    const rule = UPLOAD_RULES.POSTER;

    if (!objectKey.startsWith(objectKeyPrefix("POSTER", organizationId))) {
      throw fileNotUploaded(field);
    }

    const client = this.requireClient();
    const bucket = this.bucketName(rule.bucket);
    const head = await this.headObject(client, bucket, objectKey);

    if (!head) {
      throw fileNotUploaded(field);
    }

    if (
      head.contentLength === null ||
      head.contentLength <= 0 ||
      head.contentLength > rule.maxBytes
    ) {
      throw fileTooLarge(field);
    }

    const contentType = head.contentType?.split(";")[0]?.trim().toLowerCase();
    if (!contentType || !rule.mimeTypes.includes(contentType)) {
      throw fileTypeNotAllowed(field);
    }

    const bytes = await this.readFirstBytes(client, bucket, objectKey);
    if (!matchesMagicBytes(contentType, bytes)) {
      await this.deleteObject(rule.bucket, objectKey);
      throw fileTypeNotAllowed(field);
    }
  }

  /**
   * A-21/A-25/A-27: memverifikasi sekumpulan berkas yang dirujuk satu
   * permintaan. Berhenti pada berkas pertama yang gagal agar galat menunjuk
   * indeks yang tepat.
   */
  async verifyUploads<T extends UploadToVerify>(
    purpose: UploadPurpose,
    organizationId: string,
    documents: readonly T[],
  ): Promise<T[]> {
    for (const [index, document] of documents.entries()) {
      await this.verifyUpload({
        purpose,
        organizationId,
        objectKey: document.objectKey,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        index,
      });
    }

    return documents.map((document) => ({ ...document }));
  }

  async deleteObject(
    bucket: UploadBucketKind,
    objectKey: string,
  ): Promise<boolean> {
    const client = this.client;
    if (!client) {
      return false;
    }

    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName(bucket),
          Key: objectKey,
        }),
      );
      return true;
    } catch (error) {
      this.logger.warn(
        `[storage_delete_failed] key=${objectKey} error=${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  /**
   * Daftar objek satu prefix dengan paginasi `ListObjectsV2` (dipakai
   * `purge-orphan-uploads`). Mengembalikan `[]` bila storage belum
   * dikonfigurasi agar job tetap berjalan tanpa menggagalkan worker.
   */
  async listObjects(
    bucket: UploadBucketKind,
    prefix: string,
  ): Promise<StoredObject[]> {
    const client = this.client;
    if (!client) {
      return [];
    }

    const objects: StoredObject[] = [];
    let continuationToken: string | undefined;

    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: this.bucketName(bucket),
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );

      for (const item of page.Contents ?? []) {
        if (!item.Key) {
          continue;
        }

        objects.push({
          key: item.Key,
          lastModified: item.LastModified ?? null,
          sizeBytes: item.Size ?? null,
        });
      }

      continuationToken = page.IsTruncated
        ? page.NextContinuationToken
        : undefined;
    } while (continuationToken);

    return objects;
  }

  /** URL publik poster lewat CDN; `null` bila belum dikonfigurasi. */
  publicUrl(objectKey: string): string | null {
    if (!this.config.storagePublicBaseUrl) {
      return null;
    }

    return `${this.config.storagePublicBaseUrl.replace(/\/+$/, "")}/${objectKey}`;
  }

  /** Key baru: prefix/organisasi/UUID.ekstensi (nama asli tidak dipakai). */
  buildObjectKey(
    purpose: UploadPurpose,
    organizationId: string,
    mimeType: string,
    uuid: string,
  ): string {
    const extension = extensionForMime(mimeType);
    if (!extension) {
      throw fileTypeNotAllowed();
    }

    return `${objectKeyPrefix(purpose, organizationId)}${uuid}.${extension}`;
  }

  private requireClient(): S3ClientLike {
    if (!this.client) {
      throw storageUnavailable();
    }

    return this.client;
  }

  private requirePresignClient(): S3ClientLike {
    const client = this.presignClient ?? this.client;
    if (!client) {
      throw storageUnavailable();
    }
    return client;
  }

  private async headObject(
    client: S3ClientLike,
    bucket: string,
    objectKey: string,
  ): Promise<{ contentLength: number | null; contentType: string | null } | null> {
    try {
      const result = await client.send(
        new HeadObjectCommand({ Bucket: bucket, Key: objectKey }),
      );

      return {
        contentLength: result.ContentLength ?? null,
        contentType: result.ContentType ?? null,
      };
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }
      throw error;
    }
  }

  private async readFirstBytes(
    client: S3ClientLike,
    bucket: string,
    objectKey: string,
  ): Promise<Uint8Array> {
    const result = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Range: MAGIC_BYTE_RANGE,
      }),
    );

    const body = result.Body as
      | { transformToByteArray?: () => Promise<Uint8Array> }
      | undefined;

    if (!body?.transformToByteArray) {
      throw fileNotUploaded();
    }

    return body.transformToByteArray();
  }
}
