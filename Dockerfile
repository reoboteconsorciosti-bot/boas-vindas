# syntax=docker/dockerfile:1

# ---------- 1) Dependências ----------
FROM node:24-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 2) Build ----------
FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# O prisma.config.ts lê DATABASE_URL; no build não conecta no banco,
# então um valor fake só pra não quebrar. A URL real vem no `docker run`.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate && npm run build

# ---------- 3) Ferramenta de migração ----------
# O servidor standalone não traz o Prisma CLI, então ele vai numa pasta separada.
# Versões iguais às do package-lock.json
FROM node:24-alpine AS migrator
WORKDIR /migrate
RUN npm init -y > /dev/null && npm install --no-audit --no-fund prisma@7.10.1 dotenv@18.0.10
COPY prisma ./prisma
COPY prisma.config.ts ./

# ---------- 4) Imagem final ----------
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Não rodar como root
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

COPY --from=migrator --chown=nextjs:nodejs /migrate /migrate

USER nextjs
EXPOSE 3000

# Aplica as migrações pendentes e sobe o servidor. Se a migração falhar, a TV sobe assim mesmo
# (os anúncios não dependem do banco) e o erro fica no log
CMD ["sh", "-c", "(cd /migrate && node node_modules/prisma/build/index.js migrate deploy) || echo 'ERRO: migração do banco falhou'; exec node server.js"]
