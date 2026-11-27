import { EventIdParamSchema } from "@ruang-tumbuh/shared";
import { notFound } from "../../common/guards/guard.utils.js";

/**
 * Parameter jalur bukan UUID dijawab `404` (bukan `422`) agar pola ID tidak
 * bocor (BACKEND 7.1).
 */
export function parseEventId(params: unknown): string {
  const result = EventIdParamSchema.safeParse(params);
  if (!result.success) {
    throw notFound();
  }

  return result.data.eventId;
}
