import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../../../config/app-config.js";
import { StorageService, type S3ClientLike } from "../storage.service.js";

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn(async () => "https://storage.local/objek?signature=abc"),
}));

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const POSTER_KEY = `posters/${ORGANIZATION_ID}/22222222-2222-4222-8222-222222222222.jpg`;

const CONFIG: AppConfig = {
  adminHost: "admin.localhost",
  webOrigin: "http://localhost:3000",
  adminOrigin: "http://admin.localhost:3000",
  cookiePublic: "rt_session",
  cookieAdmin: "rt_admin",
  secretPublic: "public-secret-public-secret-123456",
  secretAdmin: "admin-secret-admin-secret-1234567",
  sessionTtlPublicSeconds: 604_800,
  sessionTtlAdminSeconds: 28_800,
  webUrl: "http://localhost:3000",
  emailProvider: "smtp",
  emailFrom: "Ruang Tumbuh <no-reply@ruangtumbuh.id>",
  smtpUrl: "smtp://localhost:1025",
  resendApiKey: null,
  brevoApiKey: null,
  s3Endpoint: "http://localhost:9000",
  s3Region: "us-east-1",
  s3AccessKeyId: "minioadmin",
  s3SecretAccessKey: "minioadmin",
  s3BucketPosters: "ruang-tumbuh-posters",
  s3BucketLegal: "ruang-tumbuh-legal",
  storagePublicBaseUrl: "http://localhost:9000/ruang-tumbuh-posters/",
  uploadUrlTtlSeconds: 300,
  openapiEnabled: true,
};

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

interface FakeStorage {
  head?: { ContentLength?: number; ContentType?: string } | Error;
  body?: Uint8Array;
  sends: unknown[];
}

function createClient(fake: FakeStorage): S3ClientLike {
  return {
    send: vi.fn(async (command: unknown) => {
      fake.sends.push(command);

      if (command instanceof HeadObjectCommand) {
        if (fake.head instanceof Error) {
          throw fake.head;
        }
        return fake.head ?? {};
      }

      if (command instanceof GetObjectCommand) {
        return {
          Body: {
            transformToByteArray: async () => fake.body ?? new Uint8Array(),
          },
        };
      }

      return {};
    }),
  } as unknown as S3ClientLike;
}

function notFoundError(): Error {
  const error = new Error("Not Found");
  error.name = "NotFound";
  return error;
}

function createService(
  fake: FakeStorage,
  config: AppConfig = CONFIG,
  presignFake?: FakeStorage,
) {
  const client = createClient(fake);
  const presignClient = presignFake ? createClient(presignFake) : client;
  return {
    service: new StorageService(client, presignClient, config),
    client,
    presignClient,
  };
}

const validInput = {
  purpose: "POSTER" as const,
  objectKey: POSTER_KEY,
  organizationId: ORGANIZATION_ID,
  mimeType: "image/jpeg",
  sizeBytes: JPEG_BYTES.byteLength,
};

describe("StorageService", () => {
  beforeEach(() => {
    vi.mocked(getSignedUrl).mockClear();
  });

  it("A-22 menandatangani Content-Type, Content-Length, dan TTL 5 menit", async () => {
    const fake: FakeStorage = { sends: [] };
    const { service } = createService(fake);

    const result = await service.presignPut({
      bucket: "posters",
      objectKey: POSTER_KEY,
      mimeType: "image/jpeg",
      sizeBytes: 812_345,
    });

    const command = vi.mocked(getSignedUrl).mock.calls[0]?.[1];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toMatchObject({
      Bucket: "ruang-tumbuh-posters",
      Key: POSTER_KEY,
      ContentType: "image/jpeg",
      ContentLength: 812_345,
    });
    expect(vi.mocked(getSignedUrl).mock.calls[0]?.[2]).toEqual({
      expiresIn: 300,
      signableHeaders: new Set(["content-type"]),
    });
    expect(result).toMatchObject({
      objectKey: POSTER_KEY,
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
    });
  });

  it("memakai bucket legal untuk dokumen dan memberi presigned GET 120 detik", async () => {
    const fake: FakeStorage = { sends: [] };
    const { service } = createService(fake);

    await service.presignGet("legal-documents/org/sk.pdf", {
      contentType: "application/pdf",
      filename: 'sk "kepengurusan".pdf',
    });

    const command = vi.mocked(getSignedUrl).mock
      .calls[0]?.[1] as GetObjectCommand;
    expect(command.input).toMatchObject({
      Bucket: "ruang-tumbuh-legal",
      Key: "legal-documents/org/sk.pdf",
      ResponseContentType: "application/pdf",
    });
    expect(command.input.ResponseContentDisposition).toBe(
      'inline; filename="sk kepengurusan.pdf"',
    );
    expect(vi.mocked(getSignedUrl).mock.calls[0]?.[2]).toEqual({
      expiresIn: 120,
    });
  });

  it("A-21/A-25 memverifikasi HEAD dan magic bytes objek yang sah", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: { ContentLength: JPEG_BYTES.byteLength, ContentType: "image/jpeg" },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).resolves.toBeUndefined();
    expect(fake.sends[0]).toBeInstanceOf(HeadObjectCommand);
    expect(fake.sends[1]).toBeInstanceOf(GetObjectCommand);
  });

  it("menolak key di luar folder organisasi pemanggil sebelum menyentuh storage", async () => {
    const fake: FakeStorage = { sends: [] };
    const { service } = createService(fake);

    await expect(
      service.verifyUpload({
        ...validInput,
        objectKey: `posters/99999999-9999-4999-8999-999999999999/x.jpg`,
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
    });

    await expect(
      service.verifyUpload({
        ...validInput,
        objectKey: `legal-documents/${ORGANIZATION_ID}/x.jpg`,
      }),
    ).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
    });

    expect(fake.sends).toHaveLength(0);
  });

  it("menolak objek yang tidak ada dengan FILE_NOT_UPLOADED", async () => {
    const fake: FakeStorage = { sends: [], head: notFoundError() };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
    });
  });

  it("menolak ukuran yang tidak sama dengan yang ditandatangani", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: { ContentLength: 999, ContentType: "image/jpeg" },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TOO_LARGE" })],
    });
  });

  it("menolak Content-Type yang berbeda dari MIME yang dinyatakan", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: {
        ContentLength: JPEG_BYTES.byteLength,
        ContentType: "application/pdf",
      },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
    });
  });

  it("menolak objek tanpa Content-Type", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: { ContentLength: JPEG_BYTES.byteLength },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
    });
  });

  it("menghapus objek dan menolak bila magic bytes tidak cocok", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: {
        ContentLength: validInput.sizeBytes,
        ContentType: "image/jpeg",
      },
      body: PNG_BYTES,
    };
    const { service } = createService(fake);

    await expect(service.verifyUpload(validInput)).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
    });

    expect(fake.sends[2]).toBeInstanceOf(DeleteObjectCommand);
    expect((fake.sends[2] as DeleteObjectCommand).input).toMatchObject({
      Bucket: "ruang-tumbuh-posters",
      Key: POSTER_KEY,
    });
  });

  it("A-21 verifyUploads memverifikasi setiap berkas dan mengembalikannya", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: { ContentLength: JPEG_BYTES.byteLength, ContentType: "image/jpeg" },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);
    const documents = [
      {
        objectKey: POSTER_KEY,
        mimeType: "image/jpeg",
        sizeBytes: JPEG_BYTES.byteLength,
      },
    ];

    await expect(
      service.verifyUploads("POSTER", ORGANIZATION_ID, documents),
    ).resolves.toEqual(documents);
    expect(fake.sends).toHaveLength(2);
  });

  it("A-21 menamai field galat dengan indeks dokumen", async () => {
    const fake: FakeStorage = {
      sends: [],
      head: { ContentLength: JPEG_BYTES.byteLength, ContentType: "image/jpeg" },
      body: JPEG_BYTES,
    };
    const { service } = createService(fake);

    await expect(
      service.verifyUploads("POSTER", ORGANIZATION_ID, [
        {
          objectKey: POSTER_KEY,
          mimeType: "image/jpeg",
          sizeBytes: JPEG_BYTES.byteLength,
        },
        {
          objectKey: `posters/99999999-9999-4999-8999-999999999999/x.jpg`,
          mimeType: "image/jpeg",
          sizeBytes: JPEG_BYTES.byteLength,
        },
      ]),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [
        {
          field: "documents.1.objectKey",
          code: "FILE_NOT_UPLOADED",
        },
      ],
    });
  });

  it("A-21 menamai field MIME dan ukuran dengan indeks dokumen", async () => {
    const { service } = createService({ sends: [] });

    await expect(
      service.verifyUpload({ ...validInput, index: 2, mimeType: "image/gif" }),
    ).rejects.toMatchObject({
      details: [
        expect.objectContaining({
          field: "documents.2.mimeType",
          code: "FILE_TYPE_NOT_ALLOWED",
        }),
      ],
    });

    await expect(
      service.verifyUpload({ ...validInput, index: 3, sizeBytes: 0 }),
    ).rejects.toMatchObject({
      details: [
        expect.objectContaining({
          field: "documents.3.sizeBytes",
          code: "FILE_TOO_LARGE",
        }),
      ],
    });
  });

  it("membalas 503 saat kredensial storage belum dikonfigurasi", async () => {
    const { service } = createService({ sends: [] });
    const withoutClient = new StorageService(null, null, CONFIG);

    await expect(
      withoutClient.presignPut({
        bucket: "posters",
        objectKey: POSTER_KEY,
        mimeType: "image/jpeg",
        sizeBytes: 10,
      }),
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", httpStatus: 503 });

    await expect(withoutClient.verifyUpload(validInput)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });

    // Service dengan klien tetap berfungsi normal.
    expect(service).toBeInstanceOf(StorageService);
  });

  it("membangun key dari UUID dan ekstensi MIME, bukan nama berkas", () => {
    const { service } = createService({ sends: [] });

    expect(
      service.buildObjectKey(
        "VERIFICATION_DOCUMENT",
        ORGANIZATION_ID,
        "application/pdf",
        "33333333-3333-4333-8333-333333333333",
      ),
    ).toBe(
      `legal-documents/${ORGANIZATION_ID}/33333333-3333-4333-8333-333333333333.pdf`,
    );
    try {
      service.buildObjectKey(
        "POSTER",
        ORGANIZATION_ID,
        "image/svg+xml",
        "33333333-3333-4333-8333-333333333333",
      );
      throw new Error("buildObjectKey seharusnya menolak MIME terlarang");
    } catch (error) {
      expect(error).toMatchObject({
        code: "VALIDATION_FAILED",
        details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
      });
    }
  });

  it("menyusun URL publik poster tanpa garis miring ganda", () => {
    const { service } = createService({ sends: [] });

    expect(service.publicUrl(POSTER_KEY)).toBe(
      `http://localhost:9000/ruang-tumbuh-posters/${POSTER_KEY}`,
    );

    const withoutCdn = new StorageService(null, null, {
      ...CONFIG,
      storagePublicBaseUrl: null,
    });
    expect(withoutCdn.publicUrl(POSTER_KEY)).toBeNull();
  });

  describe("assertPosterKey (A-25/A-27)", () => {
    it("tidak menyentuh storage bila poster tidak diisi", async () => {
      const fake: FakeStorage = { sends: [] };
      const { service } = createService(fake);

      await expect(
        service.assertPosterKey(ORGANIZATION_ID, null),
      ).resolves.toBeUndefined();
      await expect(
        service.assertPosterKey(ORGANIZATION_ID, undefined),
      ).resolves.toBeUndefined();
      expect(fake.sends).toHaveLength(0);
    });

    it("menerima poster milik organisasi dengan MIME dan magic bytes cocok", async () => {
      const fake: FakeStorage = {
        sends: [],
        head: {
          ContentLength: JPEG_BYTES.byteLength,
          ContentType: "image/jpeg; charset=binary",
        },
        body: JPEG_BYTES,
      };
      const { service } = createService(fake);

      await expect(
        service.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).resolves.toBeUndefined();
      expect(fake.sends[0]).toBeInstanceOf(HeadObjectCommand);
      expect(fake.sends[1]).toBeInstanceOf(GetObjectCommand);
    });

    it("menolak key di luar folder organisasi tanpa memanggil storage", async () => {
      const fake: FakeStorage = { sends: [] };
      const { service } = createService(fake);

      await expect(
        service.assertPosterKey(
          ORGANIZATION_ID,
          "posters/99999999-9999-4999-8999-999999999999/x.jpg",
        ),
      ).rejects.toMatchObject({
        details: [
          expect.objectContaining({
            field: "posterKey",
            code: "FILE_NOT_UPLOADED",
          }),
        ],
      });
      expect(fake.sends).toHaveLength(0);
    });

    it("menolak poster yang tidak ada, terlalu besar, atau MIME salah", async () => {
      const missing = createService({ sends: [], head: notFoundError() });
      await expect(
        missing.service.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).rejects.toMatchObject({
        details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
      });

      const tooLarge = createService({
        sends: [],
        head: {
          ContentLength: 3 * 1024 * 1024,
          ContentType: "image/jpeg",
        },
        body: JPEG_BYTES,
      });
      await expect(
        tooLarge.service.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).rejects.toMatchObject({
        details: [expect.objectContaining({ code: "FILE_TOO_LARGE" })],
      });

      const wrongType = createService({
        sends: [],
        head: {
          ContentLength: JPEG_BYTES.byteLength,
          ContentType: "application/pdf",
        },
        body: JPEG_BYTES,
      });
      await expect(
        wrongType.service.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).rejects.toMatchObject({
        details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
      });
    });

    it("menghapus objek dan menolak bila magic bytes tidak cocok", async () => {
      const fake: FakeStorage = {
        sends: [],
        head: {
          ContentLength: PNG_BYTES.byteLength,
          ContentType: "image/jpeg",
        },
        body: PNG_BYTES,
      };
      const { service } = createService(fake);

      await expect(
        service.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).rejects.toMatchObject({
        details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
      });

      expect(fake.sends[2]).toBeInstanceOf(DeleteObjectCommand);
      expect((fake.sends[2] as DeleteObjectCommand).input).toMatchObject({
        Bucket: "ruang-tumbuh-posters",
        Key: POSTER_KEY,
      });
    });

    it("membalas 503 saat storage belum dikonfigurasi", async () => {
      const withoutClient = new StorageService(null, null, CONFIG);

      await expect(
        withoutClient.assertPosterKey(ORGANIZATION_ID, POSTER_KEY),
      ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", httpStatus: 503 });
    });
  });
});
