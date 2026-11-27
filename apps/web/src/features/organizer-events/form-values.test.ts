import { describe, expect, it } from "vitest";
import type { OrganizerEvent } from "@/lib/types/contracts";
import { firstStepForFields, stepForField } from "./field-step-map";
import {
  EMPTY_EVENT_FORM,
  buildCreateBody,
  buildUpdateBody,
  diffEventForm,
  fromDateTimeLocal,
  fromOrganizerEvent,
  toDateTimeLocal,
  toPublishInput,
  toStep1Input,
  toStep2Input,
  toStep3Input,
} from "./form-values";
import { organizerEventFixture } from "@/mocks/fixtures";

const EVENT: OrganizerEvent = organizerEventFixture({
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
});

describe("field-step-map (FRONTEND 5.5)", () => {
  it("memetakan field ke langkah pemiliknya", () => {
    expect(stepForField("title")).toBe(1);
    expect(stepForField("posterKey")).toBe(1);
    expect(stepForField("registrationDeadline")).toBe(2);
    expect(stepForField("dynamicFormSchema")).toBe(3);
    expect(stepForField("dynamicFormSchema.0.label")).toBe(3);
    expect(stepForField("unknown")).toBeNull();
    expect(stepForField(undefined)).toBeNull();
  });

  it("mengambil langkah terkecil dari daftar field", () => {
    expect(firstStepForFields(["maxQuota", "title"])).toBe(1);
    expect(firstStepForFields(["dynamicFormSchema.2.options"])).toBe(3);
    expect(firstStepForFields(["unknown", undefined])).toBeNull();
  });
});

describe("form-values", () => {
  it("mengubah ISO UTC menjadi nilai datetime-local", () => {
    const iso = "2027-06-01T02:05:00.000Z";
    const local = toDateTimeLocal(iso);
    const parsed = fromDateTimeLocal(local);

    expect(local).toMatch(/^2027-06-01T\d{2}:05$/);
    expect(parsed?.toISOString()).toBe(iso);
    expect(toDateTimeLocal(null)).toBe("");
    expect(toDateTimeLocal("bukan tanggal")).toBe("");
  });

  it("menolak nilai datetime-local kosong atau tidak valid", () => {
    expect(fromDateTimeLocal("")).toBeNull();
    expect(fromDateTimeLocal("2027-06-01")).toBeNull();
  });

  it("memetakan OrganizerEvent menjadi nilai form", () => {
    const values = fromOrganizerEvent(EVENT);

    expect(values.title).toBe(EVENT.title);
    expect(values.category).toBe("KEPANITIAAN");
    expect(values.maxQuota).toBe("25");
    expect(values.requiresSelection).toBe(true);
    expect(values.dynamicFormSchema).toHaveLength(1);
  });

  it("memakai string kosong untuk field draf yang masih null", () => {
    const draft = organizerEventFixture({
      category: null,
      location: null,
      description: null,
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
      dynamicFormSchema: [],
    });
    const values = fromOrganizerEvent(draft);

    expect(values.category).toBe("");
    expect(values.location).toBe("");
    expect(values.description).toBe("");
    expect(values.eventDate).toBe("");
    expect(values.registrationDeadline).toBe("");
    expect(values.maxQuota).toBe("");
    expect(values.dynamicFormSchema).toEqual([]);
  });

  it("menyusun bentuk API tiap langkah", () => {
    const values = {
      ...EMPTY_EVENT_FORM,
      title: "  Judul  ",
      category: "SEMINAR" as const,
      location: "  Aula  ",
      description: "  Deskripsi  ",
      posterKey: "posters/org/x.jpg",
      eventDate: "2027-06-01T09:00",
      registrationDeadline: "2027-05-25T23:59",
      maxQuota: "40",
      requiresSelection: true,
      dynamicFormSchema: [],
    };

    expect(toStep1Input(values)).toEqual({
      title: "Judul",
      category: "SEMINAR",
      location: "Aula",
      description: "Deskripsi",
      posterKey: "posters/org/x.jpg",
    });
    expect(toStep2Input(values)).toMatchObject({
      maxQuota: 40,
      requiresSelection: true,
    });
    expect(toStep3Input(values)).toEqual({ dynamicFormSchema: [] });
    expect(toPublishInput(values).eventDate).toBeInstanceOf(Date);
  });

  it("mengosongkan teks dan tanggal kosong menjadi null", () => {
    const input = toStep1Input({ ...EMPTY_EVENT_FORM, title: "" });

    expect(input.category).toBeNull();
    expect(input.location).toBeNull();
    expect(input.description).toBeNull();
    expect(toStep2Input(EMPTY_EVENT_FORM)).toEqual({
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
      requiresSelection: false,
    });
  });

  it("mendeteksi field yang berubah, termasuk form dinamis", () => {
    const baseline = fromOrganizerEvent(EVENT);
    const current = {
      ...baseline,
      title: "Judul baru",
      dynamicFormSchema: [],
    };

    const dirty = diffEventForm(current, baseline);

    expect(dirty.has("title")).toBe(true);
    expect(dirty.has("dynamicFormSchema")).toBe(true);
    expect(dirty.has("location")).toBe(false);
    expect(diffEventForm(baseline, baseline).size).toBe(0);
  });

  it("mengirim hanya field berubah pada A-27", () => {
    const baseline = fromOrganizerEvent(EVENT);
    const current = { ...baseline, title: "Judul baru" } as typeof baseline;

    expect(buildUpdateBody(current, new Set(["title"]))).toEqual({
      title: "Judul baru",
    });
    expect(
      buildUpdateBody(
        { ...baseline, category: "", posterKey: null },
        new Set(["category", "posterKey"]),
      ),
    ).toEqual({ category: null, posterKey: null });
    expect(
      buildUpdateBody(
        { ...baseline, eventDate: "", registrationDeadline: "", maxQuota: "" },
        new Set(["eventDate", "registrationDeadline", "maxQuota"]),
      ),
    ).toEqual({
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
    });
  });

  it("menyusun body A-25 tanpa field tanggal kosong", () => {
    const body = buildCreateBody(EMPTY_EVENT_FORM);

    expect(body.title).toBe("");
    expect(body.category).toBeNull();
    expect(body.eventDate).toBeUndefined();
    expect(body.maxQuota).toBeUndefined();
    expect(body.dynamicFormSchema).toEqual([]);
  });
});
