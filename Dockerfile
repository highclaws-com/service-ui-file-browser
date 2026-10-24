FROM node:24.22.1-alpine3.24 AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --no-audit --no-fund

ARG UI_BASE=/file-browser
ENV VITE_UI_BASE=$UI_BASE

ARG BACKEND_URL=/file-api
ENV VITE_BACKEND_URL=$BACKEND_URL

ARG BACKEND_BKUP_URL=/file-api-bkup
ENV VITE_BACKEND_BKUP_URL=$BACKEND_BKUP_URL

ARG SEARCH_API_URL=/search-api/api/v1
ENV VITE_SEARCH_API_URL=$SEARCH_API_URL

ARG UI_LAYOUT_DEBUG=false
ENV VITE_UI_LAYOUT_DEBUG=$UI_LAYOUT_DEBUG

ARG MAX_UPLOAD_MB
RUN test -n "$MAX_UPLOAD_MB" || (echo "MAX_UPLOAD_MB build arg is required" && exit 1)
ENV VITE_MAX_UPLOAD_MB=$MAX_UPLOAD_MB

ARG CONSOLE_SANDBOX_URL
RUN test -n "$CONSOLE_SANDBOX_URL" || (echo "CONSOLE_SANDBOX_URL build arg is required" && exit 1)
ENV VITE_CONSOLE_SANDBOX_URL=$CONSOLE_SANDBOX_URL

COPY . .
RUN npm run build

FROM node:24.22.1-alpine3.24

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
COPY server.js ./

EXPOSE 8080

CMD ["npm", "start"]
