import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { ROLES_KEY } from "../../../common/decorators/auth.decorators.js";
import { StudentsController } from "../students.controller.js";
import type { StudentsService } from "../students.service.js";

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

function createController() {
  const students = {
    profile: vi.fn(async () => ({ id: ACCOUNT.id })),
    updateProfile: vi.fn(async () => ({ id: ACCOUNT.id })),
  };

  return {
    controller: new StudentsController(students as unknown as StudentsService),
    students,
  };
}

describe("StudentsController A-13/A-14", () => {
  it("hanya untuk mahasiswa", () => {
    expect(Reflect.getMetadata(ROLES_KEY, StudentsController)).toEqual([
      "STUDENT",
    ]);
  });

  it("A-13 memakai akun sesi", async () => {
    const { controller, students } = createController();

    await controller.getProfile(ACCOUNT);

    expect(students.profile).toHaveBeenCalledWith(ACCOUNT);
  });

  it("A-14 menormalkan NIM kosong menjadi null", async () => {
    const { controller, students } = createController();

    await controller.updateProfile({ nim: "" }, ACCOUNT);

    expect(students.updateProfile).toHaveBeenCalledWith(ACCOUNT, { nim: null });
  });

  it("A-14 menerima body kosong tanpa perubahan", async () => {
    const { controller, students } = createController();

    await controller.updateProfile(undefined, ACCOUNT);

    expect(students.updateProfile).toHaveBeenCalledWith(ACCOUNT, {});
  });

  it("A-14 menolak email sebagai unrecognized_key", async () => {
    const { controller, students } = createController();

    expect(() =>
      controller.updateProfile({ email: "baru@gmail.com" }, ACCOUNT),
    ).toThrow();
    expect(students.updateProfile).not.toHaveBeenCalled();
  });

  it("A-14 menolak nama kosong", async () => {
    const { controller, students } = createController();

    expect(() =>
      controller.updateProfile({ fullName: "   " }, ACCOUNT),
    ).toThrow();
    expect(students.updateProfile).not.toHaveBeenCalled();
  });
});
