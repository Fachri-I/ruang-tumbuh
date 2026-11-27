import {
  OrganizerRegistrationParamSchema,
  RegistrationIdParamSchema,
} from "@ruang-tumbuh/shared";
import { notFound } from "../../common/guards/guard.utils.js";

/**
 * Parameter jalur bukan UUID dijawab `404` agar pola ID tidak bocor
 * (BACKEND 7.1), sama seperti `eventId`.
 */
export function parseRegistrationId(params: unknown): string {
  const result = RegistrationIdParamSchema.safeParse(params);
  if (!result.success) {
    throw notFound();
  }

  return result.data.registrationId;
}

/** A-32/A-33: kedua ID wajib UUID; selain itu `404` (BACKEND 6.3). */
export function parseOrganizerRegistrationParams(params: unknown): {
  eventId: string;
  registrationId: string;
} {
  const result = OrganizerRegistrationParamSchema.safeParse(params);
  if (!result.success) {
    throw notFound();
  }

  return result.data;
}
