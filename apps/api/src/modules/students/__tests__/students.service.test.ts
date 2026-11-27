import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { describe, expect, it, vi } from "vitest";
import type {
  StudentProfileRecord,
  StudentsRepository,
} from "../students.repository.js";
import { StudentsService } from "../students.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila.r@gmail.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
};

const PROFILE: StudentProfileRecord = {
  id: ACCOUNT.id,
  email: "nabila.r@gmail.com",
  fullName: "Nabila Rahma",
  nim: "2206012345",
  emailVerifiedAt: new Date("2026-10-25T08:00:00.000Z"),
  createdAt: new Date("2026-10-25T07:50:00.000Z"),
};

function createHarness() {
  const students = {
    findProfile: vi.fn(
      async (_studentId: string): Promise<StudentProfileRecord | null> =>
        PROFILE,
    ),
    updateProfile: vi.fn(
      async (
        _studentId: string,
        _input: { fullName?: string; nim?: string | null },
      ): Promise<StudentProfileRecord | null> => ({
        ...PROFILE,
        fullName: "Nabila Rahma Putri",
      }),
    ),
  };

  const service = new StudentsService(
    students as unknown as StudentsRepository,
  );

  return { service, students };
}

describe("StudentsService A-13/A-14", () => {
  it("A-13 mengembalikan profil akun sesi dalam bentuk kontrak", async () => {
    const { service, students } = createHarness();

    const result = await service.profile(ACCOUNT);

    expect(students.findProfile).toHaveBeenCalledWith(ACCOUNT.id);
    expect(result).toEqual({
      id: ACCOUNT.id,
      email: "nabila.r@gmail.com",
      fullName: "Nabila Rahma",
      nim: "2206012345",
      emailVerifiedAt: "2026-10-25T08:00:00.000Z",
      createdAt: "2026-10-25T07:50:00.000Z",
    });
  });

  it("A-14 meneruskan hanya field yang diizinkan ke repository", async () => {
    const { service, students } = createHarness();

    const result = await service.updateProfile(ACCOUNT, {
      fullName: "Nabila Rahma Putri",
    });

    expect(students.updateProfile).toHaveBeenCalledWith(ACCOUNT.id, {
      fullName: "Nabila Rahma Putri",
    });
    expect(result.fullName).toBe("Nabila Rahma Putri");
  });

  it("A-13/A-14 menjawab 404 bila profil tidak ada atau terhapus", async () => {
    const { service, students } = createHarness();
    students.findProfile.mockResolvedValueOnce(null);
    students.updateProfile.mockResolvedValueOnce(null);

    await expect(service.profile(ACCOUNT)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      service.updateProfile(ACCOUNT, { nim: null }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
