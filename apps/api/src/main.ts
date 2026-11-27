import "reflect-metadata";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyHelmet from "@fastify/helmet";
import * as dotenv from "dotenv";
import { AppModule } from "./app.module.js";
import { validateEnv } from "./config/env.schema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

// S-31, S-34, S-35: Validasi variabel lingkungan saat boot
const env = validateEnv(process.env);

async function bootstrap() {
  const fastifyAdapter = new FastifyAdapter({
    bodyLimit: 256 * 1024, // 256 KB JSON body limit
    trustProxy: env.TRUSTED_PROXIES,
    genReqId: () => randomUUID(),
    logger: {
      level: env.LOG_LEVEL,
      redact: [
        "req.headers.cookie",
        "req.headers.authorization",
        "*.password",
        "*.newPassword",
        "*.currentPassword",
        "*.token",
      ],
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    fastifyAdapter,
  );

  // Plugins keamanan
  await app.register(fastifyCookie as any);
  await app.register(fastifyHelmet as any, {
    contentSecurityPolicy: false, // CSP ditangani di gateway/middleware
  });

  // Global Prefix sesuai kontrak: api/v1
  app.setGlobalPrefix("api/v1");

  // Graceful shutdown hooks
  app.enableShutdownHooks();

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  console.log(
    `🚀 Ruang Tumbuh API aktif di: http://localhost:${env.PORT}/api/v1`,
  );
}

bootstrap().catch((err) => {
  console.error("❌ FATAL: Bootstrap API gagal:", err);
  process.exit(1);
});
