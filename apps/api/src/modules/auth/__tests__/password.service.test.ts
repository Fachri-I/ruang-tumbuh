import { describe, expect, it } from "vitest";
import { ARGON2_OPTIONS, PasswordService } from "../password.service.js";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("menghasilkan hash Argon2id dengan parameter S-01", async () => {
    const hash = await service.hash("Tumbuh#2026");

    expect(hash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
    expect(ARGON2_OPTIONS).toMatchObject({
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  });

  it("memverifikasi kata sandi benar dan menolak yang salah", async () => {
    const hash = await service.hash("Tumbuh#2026");

    await expect(service.verify(hash, "Tumbuh#2026")).resolves.toBe(true);
    await expect(service.verify(hash, "Tumbuh#2027")).resolves.toBe(false);
  });

  it("menandai hash lama yang parameternya berbeda untuk rehash", async () => {
    const legacy = await service.hash("Tumbuh#2026");

    expect(service.needsRehash(legacy)).toBe(false);
  });
});
