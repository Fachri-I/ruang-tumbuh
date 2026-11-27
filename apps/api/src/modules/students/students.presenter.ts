import type { StudentProfileRecord } from "./students.repository.js";

/** Objek kontrak profil mahasiswa A-13/A-14 (DESIGN_PLAN 3.8.3). */
export interface StudentProfileDto {
  id: string;
  email: string;
  fullName: string;
  nim: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export function toStudentProfileDto(
  record: StudentProfileRecord,
): StudentProfileDto {
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    nim: record.nim,
    emailVerifiedAt: record.emailVerifiedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}
