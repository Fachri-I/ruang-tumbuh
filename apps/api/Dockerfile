# apps/api/Dockerfile
# Multi-stage build for NestJS (api) - serves both HTTP and worker from same image
FROM node:22-alpine AS base

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/email-templates/package.json packages/email-templates/

# Install ALL dependencies (including devDependencies for development)
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build all packages (including shared, db, email-templates)
RUN pnpm turbo run build --filter=@ruang-tumbuh/api...

# Generate OpenAPI spec for tests
RUN mkdir -p /app/docs && pnpm --filter @ruang-tumbuh/api openapi:generate

# Development stage - for hot reload development
FROM base AS development

ENV NODE_ENV=development
ENV PORT=4000

EXPOSE 4000

# Default command runs HTTP server with hot reload
# Override with "pnpm --filter @ruang-tumbuh/api dev:worker" for worker
CMD ["pnpm", "--filter", "@ruang-tumbuh/api", "dev"]

# Production stage
FROM node:22-alpine AS runner

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate

WORKDIR /app

# Copy workspace files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/email-templates/package.json packages/email-templates/

# Copy built dist folders from base
COPY --from=base /app/apps/api/dist ./apps/api/dist
COPY --from=base /app/packages/shared/dist ./packages/shared/dist
COPY --from=base /app/packages/db/dist ./packages/db/dist
COPY --from=base /app/packages/email-templates/dist ./packages/email-templates/dist

# Install production dependencies (this will link workspace packages)
RUN pnpm install --frozen-lockfile --prod

# Set environment variables
ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

# Default command runs HTTP server (main.ts)
# Override with "node --enable-source-maps apps/api/dist/worker.js" for worker
CMD ["node", "--enable-source-maps", "apps/api/dist/main.js"]