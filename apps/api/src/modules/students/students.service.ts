import { Injectable } from "@nestjs/common";
import type { UpdateStudentProfileRequest } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  toStudentProfileDto,
  type StudentProfileDto,
} from "./students.presenter.js";
import { StudentsRepository } from "./students.repository.js";

@Injectable()
export class StudentsService {
  constructor(private readonly students: StudentsRepository) {}

  /** A-13: profil dari akun sesi, bukan dari parameter klien. */
  async profile(account: AuthenticatedAccount): Promise<StudentProfileDto> {
    const record = await this.students.findProfile(account.id);
    if (!record) {
      throw notFound();
    }

    return toStudentProfileDto(record);
  }

  /** A-14: hanya nama dan NIM; email tetap tidak dapat diubah. */
  async updateProfile(
    account: AuthenticatedAccount,
    input: UpdateStudentProfileRequest,
  ): Promise<StudentProfileDto> {
    const record = await this.students.updateProfile(account.id, input);
    if (!record) {
      throw notFound();
    }

    return toStudentProfileDto(record);
  }
}
