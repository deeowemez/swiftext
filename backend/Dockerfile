FROM node:26-slim

# LibreOffice Writer converts .docx to PDF; the fonts keep the output readable.
RUN apt-get update -y && \
    apt-get install -y --no-install-recommends libreoffice-writer fonts-dejavu-core fonts-liberation && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production \
    STORAGE_PATH=/app/files
RUN mkdir -p /app/files && chown node:node /app/files

USER node
EXPOSE 5000
CMD ["node", "index.js"]
