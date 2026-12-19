FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --no-audit --no-fund
RUN install -d -o node -g node /home/node/models/cache
COPY --chown=node:node . .
USER node
CMD ["node","server.js"]
