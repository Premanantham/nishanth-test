FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY cookbook-cloud/client/package*.json ./
RUN npm ci
COPY cookbook-cloud/client/ ./
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/app/data/cookbook.db
ENV UPLOAD_DIR=/app/uploads

COPY cookbook-cloud/server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY cookbook-cloud/server/ ./server/
COPY --from=client-build /app/client/dist ./client/dist

RUN mkdir -p /app/data /app/uploads
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:4000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
