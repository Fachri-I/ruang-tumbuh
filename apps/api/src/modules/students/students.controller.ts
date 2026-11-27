import { Body, Controller, Get, Patch } from "@nestjs/common";
import { UpdateStudentProfileRequestSchema } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { StudentsService } from "./students.service.js";

/** A-13 dan A-14: profil mahasiswa pemanggil. */
@Controller("student")
@Roles("STUDENT")
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get("profile")
  getProfile(@CurrentAccount() account: AuthenticatedAccount) {
    return this.students.profile(account);
  }

  /** `email` bukan bagian skema sehingga ditolak `unrecognized_key` (A-14). */
  @Patch("profile")
  updateProfile(
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.students.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse(body ?? {}),
    );
  }
}
