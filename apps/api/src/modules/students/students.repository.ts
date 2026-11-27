import { Inject, Injectable } from "@nestjs/common";
import { students } from "@ruang-tumbuh/db";
import type { UpdateStudentProfileRequest } from "@ruang-tumbuh/shared";
import { and, eq, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";

/** Profil mahasiswa A-13/A-14; `password_hash` tidak pernah dibaca. */
export interface StudentProfileRecord {
  id: string;
  email: string;
  fullName: string;
  nim: string | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

const PROFILE_COLUMNS = {
  id: students.id,
  email: students.email,
  fullName: students.fullName,
  nim: students.nim,
  emailVerifiedAt: students.emailVerifiedAt,
  createdAt: students.createdAt,
};

@Injectable()
export class StudentsRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  /** A-13: profil milik pemanggil; mahasiswa terhapus dianggap tidak ada. */
  async findProfile(studentId: string): Promise<StudentProfileRecord | null> {
    const [row] = await this.connection.db
      .select(PROFILE_COLUMNS)
      .from(students)
      .where(and(eq(students.id, studentId), isNull(students.deletedAt)))
      .limit(1);

    return row ?? null;
  }

  /**
   * A-14: hanya `fullName` dan `nim` yang dapat berubah. `nim: null` atau
   * string kosong menghapus NIM. Body kosong tidak menulis apa pun.
   */
  async updateProfile(
    studentId: string,
    input: UpdateStudentProfileRequest,
  ): Promise<StudentProfileRecord | null> {
    if (input.fullName === undefined && input.nim === undefined) {
      return this.findProfile(studentId);
    }

    const [row] = await this.connection.db
      .update(students)
      .set({
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.nim !== undefined ? { nim: input.nim } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(students.id, studentId), isNull(students.deletedAt)))
      .returning(PROFILE_COLUMNS);

    return row ?? null;
  }
}
