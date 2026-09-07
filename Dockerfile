FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --no-audit --no-fund

ARG UI_BASE=/file-browser
ENV VITE_UI_BASE=$UI_BASE

ARG BACKEND_URL=/file-api
ENV VITE_BACKEND_URL=$BACKEND_URL

ARG BACKEND_BKUP_URL=/file-api-bkup
ENV VITE_BACKEND_BKUP_URL=$BACKEND_BKUP_URL

ARG WOPI_SERVER_URL
ENV VITE_WOPI_SERVER_URL=$WOPI_SERVER_URL

ARG SEARCH_API_URL=/search-api/api/v1
ENV VITE_SEARCH_API_URL=$SEARCH_API_URL

ARG UI_LAYOUT_DEBUG=false
ENV VITE_UI_LAYOUT_DEBUG=$UI_LAYOUT_DEBUG

ARG MAX_UPLOAD_MB=10
ENV VITE_MAX_UPLOAD_MB=$MAX_UPLOAD_MB

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
COPY server.js ./

EXPOSE 8080

CMD ["npm", "start"]
