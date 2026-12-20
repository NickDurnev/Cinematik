.DEFAULT_GOAL := help
.PHONY: help setup db db-down db-migrate db-seed db-reset api web dev openapi ci \
	db-test test-integration e2e-install e2e browsers browsers-down browsers-reset doctor doctor-score

# The guard always checks the env file the API reads. GUARD_TEST_ENV_FILE is only for testing
# the guard: it names one more file to check, in addition to the real one, never instead of it.
override API_ENV_FILE := apps/api/.env.stage.local
override TEST_ENV_FILE := apps/api/.env.stage.test
I18N_TYPES := apps/api/generated/i18n.generated.ts
GUARD = scripts/assert-local-db.sh $(API_ENV_FILE) \
	$(if $(GUARD_TEST_ENV_FILE),&& scripts/assert-local-db.sh $(GUARD_TEST_ENV_FILE))
TEST_GUARD = scripts/assert-local-db.sh $(TEST_ENV_FILE) \
	$(if $(GUARD_TEST_ENV_FILE),&& scripts/assert-local-db.sh $(GUARD_TEST_ENV_FILE))

help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-18s %s\n", $$1, $$2}'

setup: ## Install deps, create local env files, start the database, migrate, seed users
	npm ci
	scripts/setup-local-env.sh
	$(MAKE) db
	$(MAKE) db-migrate
	$(MAKE) db-seed

db: ## Start local Postgres (docker, port 5433) and wait until healthy
	docker compose up -d --wait postgres

db-down: ## Stop local Postgres (keeps the data volume)
	docker compose down

db-migrate: ## Apply Drizzle migrations to the local database
	@$(GUARD)
	cd apps/api && STAGE=local npm run db:migrate

db-seed: ## Create the confirmed local users alice and bob (safe to repeat)
	@$(GUARD)
	cd apps/api && STAGE=local npm run db:seed:local

db-reset: ## Delete the local database volume, recreate, migrate and seed
	@$(GUARD)
	docker compose down -v
	$(MAKE) db
	$(MAKE) db-migrate
	$(MAKE) db-seed

api: ## Run the API on :8080 against local Postgres (never a remote database)
	@$(GUARD)
	cd apps/api && npm run start:dev

web: ## Run the web app on :3000 against the local API
	npm run dev:web

dev: ## Start Postgres, API and web (Ctrl-C stops both servers)
	@$(GUARD)
	$(MAKE) db
	$(MAKE) -j2 api web

openapi: ## Write docs/openapi.json from the running local API (start it with make api)
	cd apps/api && npm run openapi:generate
	npx biome format --write docs/openapi.json

db-test: ## Start the test Postgres (port 5432) and wait until it is healthy
	docker compose -f apps/api/docker-compose.test.yml up -d --wait

test-integration: ## Start the test database, build the API and run the API integration tests
	@$(TEST_GUARD)
	$(MAKE) db-test
	npm run build -w cinematik-api
	npm run test:integration -w cinematik-api

e2e-install: ## Download the Chromium build that the browser suite uses
	npx playwright install --no-shell chromium

# The browser suite starts its own servers (TMDB stub :8091, API :8090, web :3100) and stops them.
# The API rewrites $(I18N_TYPES) when it starts: the target restores the file when it was
# clean before the run, and keeps the exit code of the build or the suite.
e2e: ## Run the browser suite (e2e/) against the test database, a TMDB stub and built apps
	@$(TEST_GUARD)
	$(MAKE) db-test
	@if git diff --quiet HEAD -- $(I18N_TYPES); then clean=1; else clean=0; fi; \
	echo "npm run e2e:build && npm run e2e"; \
	npm run e2e:build && npm run e2e; status=$$?; \
	if [ $$clean = 1 ]; then git checkout -- $(I18N_TYPES); fi; \
	exit $$status

# The CI checks except the browser suite (make e2e): lint, script tests, types, build, unit tests and API integration tests.
ci: ## Run lint, script tests, typecheck, build, unit tests and API integration tests (required before a PR; needs Docker)
	npx biome ci .
	scripts/check-socket-contract.sh
	scripts/test-assert-local-db.sh
	scripts/test-ci-changed-paths.sh
	scripts/test-ci-gate.sh
	node --test scripts/test-doctor-gates.mjs
	scripts/test-check-single-copy.sh
	scripts/check-single-copy.sh
	npm run typecheck
	npm run build
	npm test
	$(MAKE) test-integration

doctor: ## Run react-doctor on the web files changed against origin/dev (the CI gate)
	git fetch origin dev
	npm run doctor -w cinematik-web

doctor-score: ## Show the react-doctor score of the whole web app (no gate)
	npm run doctor:score -w cinematik-web

# Two normal Chrome windows for the run-local skill, one profile per user:
# user1 (Alice) on debug port 9225, user2 (Bob) on 9226. Profiles are in local/ (gitignored).
# The --disable-*backgrounding* flags keep a window that is behind the other one rendering,
# so the DevTools MCP can still click in it.
browsers: ## Start two Chrome windows (debug ports 9225, 9226) for run-local
	@mkdir -p "$(CURDIR)/local/browser-profiles/user1" "$(CURDIR)/local/browser-profiles/user2"
	@for pair in 9225:user1 9226:user2; do \
		port=$${pair%%:*}; name=$${pair##*:}; \
		if curl -s http://127.0.0.1:$$port/json/version >/dev/null 2>&1; then \
			echo "$$name: port $$port already in use, skipped"; \
		else \
			open -na "Google Chrome" --args --remote-debugging-port=$$port --user-data-dir="$(CURDIR)/local/browser-profiles/$$name" --no-first-run --no-default-browser-check \
				--disable-backgrounding-occluded-windows --disable-renderer-backgrounding \
				--disable-background-timer-throttling http://localhost:3000/login; \
			echo "$$name: started on port $$port"; \
		fi; \
	done
	@for pair in 9225:user1 9226:user2; do \
		port=$${pair%%:*}; name=$${pair##*:}; ok=; \
		for i in $$(seq 1 30); do \
			if curl -s http://127.0.0.1:$$port/json/version >/dev/null 2>&1; then ok=1; break; fi; \
			sleep 0.5; \
		done; \
		if [ -z "$$ok" ]; then \
			echo "$$name: port $$port did not answer after 15 s. Chrome may already run with this profile without the debug port. Run 'make browsers-down' first, then retry." >&2; \
			exit 1; \
		fi; \
	done

browsers-down: ## Close only the two run-local Chrome windows
	@for name in user1 user2; do \
		pkill -f -- "--user-data-dir=$(CURDIR)/local/browser-profiles/$$name( |$$)" && echo "$$name: closed" || echo "$$name: not running"; \
	done

browsers-reset: browsers-down ## Close the windows and delete the two run-local profiles
	@for i in $$(seq 1 20); do \
		pgrep -f -- "--user-data-dir=$(CURDIR)/local/browser-profiles/user[12]( |$$)" >/dev/null || break; \
		sleep 0.5; \
	done; \
	if pgrep -f -- "--user-data-dir=$(CURDIR)/local/browser-profiles/user[12]( |$$)" >/dev/null; then \
		echo "Chrome still runs with a run-local profile after 10 s; profiles not deleted" >&2; \
		exit 1; \
	fi
	@rm -rf "$(CURDIR)/local/browser-profiles/user1" "$(CURDIR)/local/browser-profiles/user2"
	@echo "run-local profiles deleted"
