FROM node:24-slim AS construir
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=construir /app/package.json /app/next.config.ts ./
COPY --from=construir /app/node_modules ./node_modules
COPY --from=construir /app/.next ./.next
COPY --from=construir /app/public ./public
COPY --from=construir /app/drizzle ./drizzle
COPY --from=construir /app/scripts ./scripts
RUN mkdir -p /copias && chown node /copias
USER node
EXPOSE 3000
# Atualiza as tabelas e abre o sistema.
CMD ["sh", "-c", "node scripts/migrar.mjs && exec node node_modules/next/dist/bin/next start -p 3000"]
