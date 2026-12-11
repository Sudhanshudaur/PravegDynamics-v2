# =====================================================================
# PravegDynamics — Makefile
# Requires: Java 17+, Maven, Node.js 20+, pnpm, Docker, Python 3.10+
# On Windows: use Git Bash or WSL to run make commands.
# =====================================================================

.PHONY: help dev dev-db dev-backend dev-frontend stop test test-backend test-frontend test-e2e build clean dem-crop

SHELL := /bin/bash

## help: list all targets
help:
	@grep -h "^##" $(MAKEFILE_LIST) | sed 's/## //'

## dev-db: start MySQL via docker-compose
dev-db:
	docker compose up -d mysql
	@echo "Waiting for MySQL to be healthy..."
	@docker compose wait mysql || true

## dev-backend: start the Spring Boot backend (requires dev-db)
dev-backend:
	cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev

## dev-frontend: start the Vite dev server
dev-frontend:
	cd frontend && pnpm dev

## dev: start everything (databases + backend + frontend in parallel)
dev:
	$(MAKE) dev-db
	$(MAKE) -j2 dev-backend dev-frontend

## stop: tear down docker-compose services
stop:
	docker compose down

## test-backend: run all backend tests
test-backend:
	cd backend && ./mvnw test

## test-frontend: run Vitest unit and component tests
test-frontend:
	cd frontend && pnpm test

## test-e2e: run Playwright end-to-end tests (needs both servers running)
test-e2e:
	cd frontend && pnpm test:e2e

## test: run all tests (backend + frontend unit/component)
test:
	$(MAKE) test-backend
	$(MAKE) test-frontend

## build: produce production artefacts
build:
	cd backend && ./mvnw package -DskipTests
	cd frontend && pnpm build

## clean: remove build outputs
clean:
	cd backend && ./mvnw clean
	rm -rf frontend/dist frontend/coverage

## dem-crop: run the DEM crop script (requires Python deps and a raw GeoTIFF)
## Usage: make dem-crop BBOX="lat_min,lon_min,lat_max,lon_max" TIFF=path/to/input.tif OUTDIR=data/dem/my_site
dem-crop:
	cd data && pip install -r requirements.txt -q
	python data/scripts/crop_dem.py --bbox "$(BBOX)" --tiff "$(TIFF)" --outdir "$(OUTDIR)"
