# =====================================================================
# PravegDynamics All-in-One — Multi-stage Dockerfile (Frontend + Backend)
# Build context: repository root
# =====================================================================

# Stage 1: Build React + Vite PWA frontend
FROM node:20-alpine AS frontend-build
WORKDIR /frontend

COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate && pnpm install --frozen-lockfile

COPY frontend/ ./
ENV VITE_API_BASE_URL=""
RUN pnpm build

# Stage 2: Build Spring Boot backend with bundled frontend static assets
FROM maven:3.9-eclipse-temurin-21 AS backend-build
WORKDIR /app

COPY backend/pom.xml backend/
RUN mvn -f backend/pom.xml -B dependency:go-offline

COPY backend/src backend/src
COPY --from=frontend-build /frontend/dist backend/src/main/resources/static
RUN mvn -f backend/pom.xml -B package -DskipTests

# Stage 3: Minimal runtime image
FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=backend-build /app/backend/target/*.jar app.jar
COPY data ./data

ENV SPRING_PROFILES_ACTIVE=render \
    TERRAIN_DATA_DIR=./data/dem \
    GLIDERS_JSON=./data/gliders.json \
    SITES_JSON=./data/sites.json

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -Dserver.port=${PORT:-8080} -jar app.jar"]
