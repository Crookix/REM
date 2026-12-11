# Image pour un hébergement en conteneur (OpenShift DEVCO ou autre). Sur un serveur Windows sans
# conteneur, suivre docs/DEPLOIEMENT.md. BASE_IMAGE se remplace par l'image Node fournie par la plateforme.
ARG BASE_IMAGE=node:22-alpine
FROM ${BASE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM ${BASE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
# /data doit être un volume persistant (base SQLite). OpenShift lance l'image avec un utilisateur quelconque.
RUN mkdir -p /data && chmod -R g+rwX /data
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.mjs"]
