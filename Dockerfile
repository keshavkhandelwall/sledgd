# Backend image: the Express API plus the Python ML worker it starts.
# The frontend is deployed separately as a static site (see vercel.json).
FROM node:22-bookworm-slim AS node
WORKDIR /app/stumpd-backend
COPY stumpd-backend/package.json stumpd-backend/package-lock.json ./
RUN npm ci --omit=dev

FROM python:3.12-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY ml-pipeline/requirements-worker.txt ml-pipeline/
RUN pip install --no-cache-dir -r ml-pipeline/requirements-worker.txt
COPY --from=node /app/stumpd-backend/node_modules stumpd-backend/node_modules
COPY stumpd-backend stumpd-backend
COPY ml-pipeline ml-pipeline
ENV NODE_ENV=production PYTHON_BIN=python3 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app/stumpd-backend
CMD ["node", "index.js"]
