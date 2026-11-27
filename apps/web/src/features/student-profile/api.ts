import type { UpdateStudentProfileRequest } from "@ruang-tumbuh/shared";
import { apiFetch } from "@/lib/api/client";
import type { StudentProfile } from "@/lib/types/contracts";

/**
 * A-13: profil mahasiswa pemanggil. `email` tidak dapat diubah lewat A-14.
 */
export async function getStudentProfile(): Promise<StudentProfile> {
  const { data } = await apiFetch<StudentProfile>("/student/profile");

  return data;
}

/**
 * A-14: memperbarui nama dan NIM. `nim` kosong menghapus NIM. `422` untuk
 * nama kosong dipetakan ke field oleh `applyServerErrors`.
 */
export async function updateStudentProfile(
  input: UpdateStudentProfileRequest,
): Promise<StudentProfile> {
  const { data } = await apiFetch<StudentProfile>("/student/profile", {
    method: "PATCH",
    body: input,
  });

  return data;
}
