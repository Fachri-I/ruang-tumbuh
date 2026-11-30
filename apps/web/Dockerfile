# apps/web/Dockerfile
# Multi-stage build for Next.js (web)
FROM node:22-alpine AS base

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/email-templates/package.json packages/email-templates/

# Install ALL dependencies (including devDependencies for development)
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build shared package first (needed by web), then reinstall to fix symlinks
RUN pnpm --filter @ruang-tumbuh/shared build && pnpm install --frozen-lockfile

# Build the application
RUN pnpm --filter @ruang-tumbuh/web build

# Development stage - for hot reload development
FROM base AS development

WORKDIR /app/apps/web

ENV NODE_ENV=development
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

EXPOSE 3001

# Default command runs Next.js dev server with hot reload
CMD ["pnpm", "dev"]

# Production stage
FROM node:22-alpine AS runner

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.16.1 --activate

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/email-templates/package.json packages/email-templates/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Copy built application from base
COPY --from=base /app/apps/web/.next/standalone ./
COPY --from=base /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=base /app/apps/web/public ./apps/web/public

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

EXPOSE 3001

# Run the application
CMD ["node", "apps/web/server.js"]