# =====================================================================
# PravegDynamics Backend — Multi-stage Dockerfile (for Render / Docker)
# Build context: repository root
# =====================================================================

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY backend/pom.xml backend/
RUN mvn -f backend/pom.xml -B dependency:go-offline

COPY backend/src backend/src
RUN mvn -f backend/pom.xml -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=build /app/backend/target/*.jar app.jar
COPY data ./data

ENV SPRING_PROFILES_ACTIVE=render \
    TERRAIN_DATA_DIR=./data/dem \
    GLIDERS_JSON=./data/gliders.json \
    SITES_JSON=./data/sites.json

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -Dserver.port=${PORT:-8080} -jar app.jar"]
