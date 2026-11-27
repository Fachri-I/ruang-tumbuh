import { Injectable } from "@nestjs/common";
import type {
  CreateRegistrationRequest,
  RegistrantListQuery,
  RejectRegistrantRequest,
  StudentRegistrationListQuery,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { EmailProducer } from "../../common/email/email-producer.service.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  buildPageMeta,
  paginate,
} from "../../common/pagination/paginate.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import { StorageService } from "../uploads/storage.service.js";
import {
  toRegistrantDto,
  toRegistrantEventDto,
  toStudentRegistrationDetailDto,
  toStudentRegistrationDto,
  totalForFilter,
  type RegistrantDto,
  type RegistrantListMeta,
  type StudentRegistrationDetailDto,
  type StudentRegistrationDto,
  type StudentRegistrationListMeta,
} from "./registrations.presenter.js";
import { RegistrationsRepository } from "./registrations.repository.js";

const REGISTER_RATE_LIMIT = 10;
const REGISTER_RATE_WINDOW_SECONDS = 60;

export interface StudentRegistrationListResult {
  data: StudentRegistrationDto[];
  meta: StudentRegistrationListMeta;
}

export interface RegistrantListResult {
  data: RegistrantDto[];
  meta: RegistrantListMeta;
}

@Injectable()
export class RegistrationsService {
  constructor(
    private readonly registrations: RegistrationsRepository,
    private readonly storage: StorageService,
    private readonly rateLimit: RateLimitService,
    private readonly email: EmailProducer,
  ) {}

  /**
   * A-15: daftar atau daftar ulang. Email diantrekan setelah `withTx`
   * selesai, yaitu setelah commit; kegagalan Redis tidak menggagalkan
   * respons (BACKEND 8.3).
   */
  async register(
    account: AuthenticatedAccount,
    eventId: string,
    input: CreateRegistrationRequest,
  ): Promise<StudentRegistrationDto> {
    await this.rateLimit.assertWithin(
      `registrations:create:${account.id}`,
      REGISTER_RATE_LIMIT,
      REGISTER_RATE_WINDOW_SECONDS,
    );

    const result = await this.registrations.register(
      account.id,
      eventId,
      input.dynamicFormResponses,
      new Date(),
    );

    await this.email.enqueueRegistration(
      result.email.template,
      account.id,
      result.registration.id,
      result.email.occurredAt,
    );

    return toStudentRegistrationDto(result.registration, this.storage);
  }

  /** A-16: riwayat pendaftaran milik pemanggil. */
  async list(
    account: AuthenticatedAccount,
    query: StudentRegistrationListQuery,
  ): Promise<StudentRegistrationListResult> {
    const pagination = paginate({
      page: query.page,
      pageSize: query.pageSize,
      defaultSize: 20,
      maxSize: 50,
    });

    const { records, counts } = await this.registrations.list(
      account.id,
      query.status,
      query.eventId,
      pagination.limit,
      pagination.offset,
    );

    return {
      data: records.map((record) =>
        toStudentRegistrationDto(record, this.storage),
      ),
      meta: buildPageMeta({
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalItems: totalForFilter(counts, query.status),
        counts,
      }),
    };
  }

  /** A-17: pendaftaran milik mahasiswa lain dijawab `404` (D-14). */
  async get(
    account: AuthenticatedAccount,
    registrationId: string,
  ): Promise<StudentRegistrationDetailDto> {
    const [record, student] = await Promise.all([
      this.registrations.findForStudent(account.id, registrationId),
      this.registrations.findStudentProfile(account.id),
    ]);

    if (!record || !student) {
      throw notFound();
    }

    return toStudentRegistrationDetailDto(record, student, this.storage);
  }

  /**
   * A-18: batal lalu antrekan email konfirmasi setelah commit. Status
   * `CANCELLED` pada respons mengikuti kontrak.
   */
  async cancel(
    account: AuthenticatedAccount,
    registrationId: string,
  ): Promise<StudentRegistrationDto> {
    const result = await this.registrations.cancel(
      account.id,
      registrationId,
      new Date(),
    );

    await this.email.enqueueRegistration(
      result.email.template,
      account.id,
      result.registration.id,
      result.email.occurredAt,
    );

    return toStudentRegistrationDto(result.registration, this.storage);
  }

  /**
   * A-31: daftar pendaftar milik acara penyelenggara. `totalItems` mengikuti
   * filter aktif, sedangkan `counts` selalu menghitung semua status.
   */
  async listRegistrants(
    account: AuthenticatedAccount,
    eventId: string,
    query: RegistrantListQuery,
  ): Promise<RegistrantListResult> {
    const pagination = paginate({
      page: query.page,
      pageSize: query.pageSize,
      defaultSize: 20,
      maxSize: 50,
    });

    const { records, counts, event } =
      await this.registrations.listRegistrants(
        account.id,
        eventId,
        query.status,
        pagination.limit,
        pagination.offset,
      );

    return {
      data: records.map(toRegistrantDto),
      meta: {
        ...buildPageMeta({
          page: pagination.page,
          pageSize: pagination.pageSize,
          totalItems: totalForFilter(counts, query.status),
          counts,
        }),
        event: toRegistrantEventDto(event),
      },
    };
  }

  /** A-32: terima pendaftar `PENDING`, lalu antrekan email setelah commit. */
  async accept(
    account: AuthenticatedAccount,
    eventId: string,
    registrationId: string,
  ): Promise<RegistrantDto> {
    const result = await this.registrations.accept(
      account.id,
      eventId,
      registrationId,
      new Date(),
    );

    await this.email.enqueueRegistration(
      result.email.template,
      result.registrant.studentId,
      result.registrant.id,
      result.email.occurredAt,
    );

    return toRegistrantDto(result.registrant);
  }

  /** A-33: tolak pendaftar `PENDING` (final) dan simpan catatan bila ada. */
  async reject(
    account: AuthenticatedAccount,
    eventId: string,
    registrationId: string,
    input: RejectRegistrantRequest,
  ): Promise<RegistrantDto> {
    const result = await this.registrations.reject(
      account.id,
      eventId,
      registrationId,
      input.note ? input.note : null,
      new Date(),
    );

    await this.email.enqueueRegistration(
      result.email.template,
      result.registrant.studentId,
      result.registrant.id,
      result.email.occurredAt,
    );

    return toRegistrantDto(result.registrant);
  }
}
