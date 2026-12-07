# Image Docker de production pour SONORA.
# Multi-étapes : build Next.js, puis image finale légère.
# Compatible ARM (le VPS Oracle gratuit utilise des processeurs ARM).

FROM node:22-alpine AS deps
WORKDIR /app
# better-sqlite3 se compile : python3 + make + g++ nécessaires
RUN apk add --no-cache python3 make g++
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache python3 make g++
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Les variables de build n'affectent que le rendu : les vraies valeurs
# sont injectées au démarrage via docker-compose.
ARG SKIP_ENV_VALIDATION=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# tsx : requis par les scripts Telegram (poll, pont, webhook)
RUN npm install -g tsx@4.20.3
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/next.config.ts ./next.config.ts
EXPOSE 3000
CMD ["npm", "run", "start"]
