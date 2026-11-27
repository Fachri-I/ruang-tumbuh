import { SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, students } from "@ruang-tumbuh/db";
import { notDeleted } from "../not-deleted.js";

describe("notDeleted", () => {
  it("membuat klausa SQL yang memakai kolom deletedAt", () => {
    const clause = notDeleted(students);

    expect(clause).toBeInstanceOf(SQL);
    expect(clause.queryChunks).toContain(students.deletedAt);
  });

  it("bekerja untuk tabel acara", () => {
    const clause = notDeleted(events);

    expect(clause.queryChunks).toContain(events.deletedAt);
  });
});
