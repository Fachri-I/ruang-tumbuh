import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppConfig, type AppConfig } from "../../../config/app-config.js";
import { MailerService } from "../mailer.service.js";

const SECRET = "x".repeat(32);

function config(overrides: Record<string, string>): AppConfig {
  return createAppConfig({
    JWT_SECRET_PUBLIC: SECRET,
    JWT_SECRET_ADMIN: `${SECRET}-admin`,
    ...overrides,
  } as NodeJS.ProcessEnv);
}

const MESSAGE = {
  to: "mahasiswa@example.com",
  subject: "Verifikasi email",
  html: "<p>Halo</p>",
  text: "Halo",
};

describe("MailerService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("EMAIL_PROVIDER=brevo mengirim via HTTP API (bukan SMTP)", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ messageId: "abc-123" }), {
          status: 201,
        });
      }),
    );

    const mailer = new MailerService(
      config({
        EMAIL_PROVIDER: "brevo",
        EMAIL_FROM: "Ruang Tumbuh <fachri.skil@gmail.com>",
        BREVO_API_KEY: "brevo-key",
      }),
    );

    await mailer.send(MESSAGE);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.brevo.com/v3/smtp/email");

    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers["api-key"]).toBe("brevo-key");

    const body = JSON.parse(String(calls[0]?.init?.body));
    expect(body.sender).toEqual({
      name: "Ruang Tumbuh",
      email: "fachri.skil@gmail.com",
    });
    expect(body.to).toEqual([{ email: MESSAGE.to }]);
    expect(body.htmlContent).toBe(MESSAGE.html);
    expect(body.textContent).toBe(MESSAGE.text);
  });

  it("EMAIL_PROVIDER=brevo tanpa API key gagal dengan pesan jelas", async () => {
    const mailer = new MailerService(config({ EMAIL_PROVIDER: "brevo" }));

    await expect(mailer.send(MESSAGE)).rejects.toThrow(/BREVO_API_KEY/);
  });

  it("menolak email ketika Brevo membalas status galat", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response('{"message":"Sender not verified"}', { status: 400 }),
      ),
    );

    const mailer = new MailerService(
      config({ EMAIL_PROVIDER: "brevo", BREVO_API_KEY: "brevo-key" }),
    );

    await expect(mailer.send(MESSAGE)).rejects.toThrow(
      /Brevo menolak email \(400\)/,
    );
  });
});
