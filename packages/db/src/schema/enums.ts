import { pgEnum } from "drizzle-orm/pg-core";
import {
  EVENT_STATUS,
  EVENT_CATEGORY,
  REGISTRATION_STATUS,
  VERIFICATION_STATUS,
  TOKEN_ACCOUNT_TYPE,
} from "@ruang-tumbuh/shared";

export const eventStatusEnum = pgEnum("event_status", EVENT_STATUS);
export const eventCategoryEnum = pgEnum("event_category", EVENT_CATEGORY);
export const registrationStatusEnum = pgEnum(
  "registration_status",
  REGISTRATION_STATUS,
);
export const verificationStatusEnum = pgEnum(
  "verification_status",
  VERIFICATION_STATUS,
);
export const tokenAccountTypeEnum = pgEnum(
  "token_account_type",
  TOKEN_ACCOUNT_TYPE,
);
