export const EVENT_STATUS = ["DRAFT", "PUBLISHED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUS)[number];

export const EVENT_CATEGORY = [
  "SEMINAR",
  "WORKSHOP",
  "KEPANITIAAN",
  "LAINNYA",
] as const;
export type EventCategory = (typeof EVENT_CATEGORY)[number];

export const REGISTRATION_STATUS = [
  "PENDING",
  "REGISTERED",
  "REJECTED",
  "ATTENDED",
  "CANCELLED",
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUS)[number];

export const VERIFICATION_STATUS = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "NEED_MORE_DOCS",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUS)[number];

export const TOKEN_ACCOUNT_TYPE = ["STUDENT", "ORGANIZER"] as const;
export type TokenAccountType = (typeof TOKEN_ACCOUNT_TYPE)[number];

export const ACCOUNT_ROLE = ["STUDENT", "ORGANIZER", "SUPER_ADMIN"] as const;
export type AccountRole = (typeof ACCOUNT_ROLE)[number];

export const DISPLAY_EVENT_STATUS = [
  "DRAFT",
  "OPEN",
  "QUOTA_FULL",
  "REGISTRATION_CLOSED",
  "ENDED",
  "CANCELLED",
] as const;
export type DisplayEventStatus = (typeof DISPLAY_EVENT_STATUS)[number];
