import "reflect-metadata";
import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it, vi } from "vitest";
import { IS_PUBLIC_KEY } from "../../../common/decorators/auth.decorators.js";
import { computeEtag } from "../../../common/http/etag.js";
import { EventsPublicController } from "../events.public.controller.js";
import type { EventsService } from "../events.service.js";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";

function createReply() {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown;

  const reply = {
    header(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
      return reply;
    },
    getHeader(name: string) {
      return headers.get(name.toLowerCase());
    },
    status(code: number) {
      statusCode = code;
      return reply;
    },
    send(payload?: unknown) {
      body = payload;
      return reply;
    },
  };

  return {
    reply: reply as unknown as FastifyReply,
    headers,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

function request(headers: Record<string, string> = {}): FastifyRequest {
  return { headers } as unknown as FastifyRequest;
}

function createController() {
  const events = {
    listPublic: vi.fn(async () => ({
      data: [],
      meta: { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 },
    })),
    getPublic: vi.fn(async () => ({ id: EVENT_ID })),
  };

  return {
    controller: new EventsPublicController(events as unknown as EventsService),
    events,
  };
}

describe("EventsPublicController", () => {
  it("A-11 dan A-12 publik", () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, EventsPublicController)).toBe(
      true,
    );
  });

  it("A-11 mengirim amplop, Cache-Control, dan ETag", async () => {
    const { controller } = createController();
    const harness = createReply();

    await controller.list({ page: "2" }, request(), harness.reply);

    expect(harness.statusCode).toBe(200);
    expect(harness.headers.get("cache-control")).toBe(
      "public, max-age=15, s-maxage=60",
    );
    expect(harness.headers.get("etag")).toBe(
      computeEtag({
        data: [],
        meta: { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 },
      }),
    );
    expect(harness.body).toEqual({
      data: [],
      meta: { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 },
    });
  });

  it("A-11 menjawab 304 bila If-None-Match cocok (termasuk weak)", async () => {
    const { controller } = createController();
    const body = {
      data: [],
      meta: { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 },
    };
    const etag = computeEtag(body);

    for (const header of [etag, `W/${etag}`, `"lain", ${etag}`]) {
      const harness = createReply();
      await controller.list(
        {},
        request({ "if-none-match": header }),
        harness.reply,
      );

      expect(harness.statusCode).toBe(304);
      expect(harness.body).toBeUndefined();
      expect(harness.headers.get("etag")).toBe(etag);
    }
  });

  it("A-11 menolak pageSize di luar batas", async () => {
    const { controller, events } = createController();

    await expect(
      controller.list({ pageSize: "25" }, request(), createReply().reply),
    ).rejects.toThrow();
    expect(events.listPublic).not.toHaveBeenCalled();
  });

  it("A-12 membungkus detail dan memakai kebijakan cache detail", async () => {
    const { controller, events } = createController();
    const harness = createReply();

    await controller.detail({ eventId: EVENT_ID }, request(), harness.reply);

    expect(events.getPublic).toHaveBeenCalledWith(EVENT_ID);
    expect(harness.headers.get("cache-control")).toBe(
      "public, max-age=10, s-maxage=30",
    );
    expect(harness.body).toEqual({ data: { id: EVENT_ID } });
  });

  it("A-12 menjawab 404 untuk eventId bukan UUID", async () => {
    const { controller, events } = createController();

    await expect(
      controller.detail(
        { eventId: "bukan-uuid" },
        request(),
        createReply().reply,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(events.getPublic).not.toHaveBeenCalled();
  });
});
