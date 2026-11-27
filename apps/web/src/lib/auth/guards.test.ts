import type { Account } from "@ruang-tumbuh/shared";
import { describe, expect, it } from "vitest";
import {
  decideAdminAccess,
  decideOrganizerAccess,
  decideStudentAccess,
  loginPath,
} from "./guards";

const STUDENT: Account = {
  id: "8f14e45f-ceea-4e8f-9f2b-2a0d6e7b1c11",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila@example.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationState: null,
  homePath: "/student/registrations",
};

const ORGANIZER_PENDING: Account = {
  id: "3c2a1b0d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "bem@univ.ac.id",
  displayName: "BEM Universitas",
  emailVerified: true,
  verificationState: "PENDING",
  homePath: "/organizer/verification",
};

const ORGANIZER_APPROVED: Account = {
  ...ORGANIZER_PENDING,
  verificationState: "APPROVED",
  homePath: "/organizer",
};

const ADMIN: Account = {
  id: "d1e2f3a4-b5c6-4d7e-8f90-a1b2c3d4e5f6",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.id",
  displayName: "Super Admin",
  emailVerified: true,
  verificationState: null,
  homePath: "/",
};

describe("loginPath", () => {
  it("menyandikan path sebagai parameter next", () => {
    expect(loginPath("/student/registrations?tab=active")).toBe(
      "/login?next=%2Fstudent%2Fregistrations%3Ftab%3Dactive",
    );
  });

  it("memakai akar situs bila path bukan absolut", () => {
    expect(loginPath("")).toBe("/login?next=%2F");
  });
});

describe("decideStudentAccess", () => {
  it("mengalihkan tamu ke login dengan next", () => {
    expect(decideStudentAccess(null, "/student/profile")).toEqual({
      action: "redirect",
      to: "/login?next=%2Fstudent%2Fprofile",
    });
  });

  it("mengalihkan penyelenggara ke homePath-nya", () => {
    expect(
      decideStudentAccess(ORGANIZER_APPROVED, "/student/registrations"),
    ).toEqual({ action: "redirect", to: "/organizer" });
  });

  it("mengizinkan mahasiswa", () => {
    expect(decideStudentAccess(STUDENT, "/student/registrations")).toEqual({
      action: "allow",
    });
  });
});

describe("decideOrganizerAccess", () => {
  it("mengalihkan tamu ke login dengan next", () => {
    expect(decideOrganizerAccess(null, "/organizer/events")).toEqual({
      action: "redirect",
      to: "/login?next=%2Forganizer%2Fevents",
    });
  });

  it("mengalihkan mahasiswa ke homePath-nya", () => {
    expect(decideOrganizerAccess(STUDENT, "/organizer")).toEqual({
      action: "redirect",
      to: "/student/registrations",
    });
  });

  it("mengizinkan penyelenggara APPROVED di semua rute organizer", () => {
    expect(
      decideOrganizerAccess(ORGANIZER_APPROVED, "/organizer/events"),
    ).toEqual({ action: "allow" });
  });

  it("mengalihkan penyelenggara belum APPROVED ke P-11", () => {
    expect(
      decideOrganizerAccess(ORGANIZER_PENDING, "/organizer/events"),
    ).toEqual({ action: "redirect", to: "/organizer/verification" });
  });

  it("membuka verifikasi dan profil bagi penyelenggara belum APPROVED (D-20)", () => {
    expect(
      decideOrganizerAccess(ORGANIZER_PENDING, "/organizer/verification"),
    ).toEqual({ action: "allow" });
    expect(
      decideOrganizerAccess(
        ORGANIZER_PENDING,
        "/organizer/verification?step=docs",
      ),
    ).toEqual({ action: "allow" });
    expect(
      decideOrganizerAccess(ORGANIZER_PENDING, "/organizer/profile"),
    ).toEqual({ action: "allow" });
  });

  it("tidak membuka rute lain yang hanya berawalan sama", () => {
    expect(
      decideOrganizerAccess(ORGANIZER_PENDING, "/organizer/profile-lain"),
    ).toEqual({ action: "redirect", to: "/organizer/verification" });
  });
});

describe("decideAdminAccess", () => {
  it("mengalihkan tamu dan akun non-admin ke login admin", () => {
    expect(decideAdminAccess(null)).toEqual({
      action: "redirect",
      to: "/login",
    });
    expect(decideAdminAccess(STUDENT)).toEqual({
      action: "redirect",
      to: "/login",
    });
  });

  it("mengizinkan SUPER_ADMIN", () => {
    expect(decideAdminAccess(ADMIN)).toEqual({ action: "allow" });
  });
});
