// @vitest-environment jsdom
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { resetMockVerification } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { uploadFile } from "./api";

class FakeXhr {
  static last: FakeXhr | null = null;
  static status = 200;
  static failNetwork = false;

  upload: {
    onprogress: ((event: ProgressEvent<EventTarget>) => void) | null;
  } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  status = 0;
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: unknown = null;

  constructor() {
    FakeXhr.last = this;
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: unknown) {
    this.body = body;

    queueMicrotask(() => {
      this.upload.onprogress?.({
        lengthComputable: true,
        loaded: 50,
        total: 100,
      } as ProgressEvent<EventTarget>);
      this.upload.onprogress?.({
        lengthComputable: true,
        loaded: 100,
        total: 100,
      } as ProgressEvent<EventTarget>);

      if (FakeXhr.failNetwork) {
        this.onerror?.();
        return;
      }

      this.status = FakeXhr.status;
      this.onload?.();
    });
  }
}

function pdfFile() {
  return new File(["%PDF-1.4 dokumen"], "sk-kepengurusan.pdf", {
    type: "application/pdf",
  });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  resetMockVerification();
  FakeXhr.last = null;
  FakeXhr.status = 200;
  FakeXhr.failNetwork = false;
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
});

afterEach(() => {
  server.resetHandlers();
  resetMockVerification();
  vi.unstubAllGlobals();
});

afterAll(() => {
  server.close();
});

describe("uploadFile (A-22)", () => {
  it("meminta presign lalu PUT dengan header dan progres", async () => {
    const progress: number[] = [];

    const result = await uploadFile(pdfFile(), "VERIFICATION_DOCUMENT", (p) =>
      progress.push(p),
    );

    const xhr = FakeXhr.last;

    expect(result.objectKey).toMatch(
      /^legal-documents\/[0-9a-f-]+\/[0-9a-f-]+\.pdf$/,
    );
    expect(xhr).not.toBeNull();
    expect(xhr?.method).toBe("PUT");
    expect(xhr?.url).toContain("http://storage.test/legal-documents/");
    expect(xhr?.headers).toEqual({ "Content-Type": "application/pdf" });
    expect(xhr?.body).toBeInstanceOf(File);
    expect(progress).toEqual([50, 100]);
  });

  it("menolak dengan UPLOAD_FAILED saat storage menjawab non-2xx", async () => {
    FakeXhr.status = 500;

    await expect(
      uploadFile(pdfFile(), "VERIFICATION_DOCUMENT"),
    ).rejects.toThrow("UPLOAD_FAILED");
  });

  it("menolak dengan UPLOAD_FAILED saat jaringan gagal", async () => {
    FakeXhr.failNetwork = true;

    await expect(
      uploadFile(pdfFile(), "VERIFICATION_DOCUMENT"),
    ).rejects.toThrow("UPLOAD_FAILED");
  });
});
