# Pending Studios test harness

This repository contains Playwright end-to-end tests for the Pending Studios
frontend and backend. The tests cover health, registration, login, logout,
basket interactions and the product carousel.

## Requirements

- Node.js 22 and npm
- A running frontend, backend and dedicated test database
- Chromium installed through Playwright
- Docker and Docker Compose if using the included PostgreSQL container

## Run the tests

Install the harness dependencies and browser:

```sh
npm ci
npx playwright install chromium
```

Start the frontend and backend using their respective setup instructions, and
ensure the backend has a dedicated test database with product data. The included
Compose file can start PostgreSQL locally:

```sh
docker compose up -d --wait
```

Configure the backend to connect to that database and the frontend to connect
to the backend. Then, from the harness directory, run:

```sh
BASE_URL=http://localhost:3001 npm test -- --workers=1
```

Replace the URL if the frontend uses a different port. `BASE_URL` can also be
set in a local `.env` file, which Playwright loads automatically. The tests
create customers and modify baskets, so use a dedicated test environment,
never production.

To run one test file or open the HTML report:

```sh
npx playwright test tests/basket.spec.ts --workers=1
npx playwright show-report
```

The Playwright configuration does not start the application servers. To stop
the database container when finished, run `docker compose down`.

## Test script

`test.sh` is an alternative local runner that reads `BACKEND_PATH` and
`FRONTEND_PATH` from the harness `.env`, starts the database and application
servers, and runs the tests. **It runs `prisma db push --force-reset` against
the backend's configured database, deleting its data.** Only use it with a
dedicated disposable test database. It also runs `npm install` in both
application directories.

## GitHub Actions

The [test workflow](.github/workflows/test.yml) runs on pull requests, pushes to
`main`, and manual dispatch. It starts PostgreSQL, prepares and seeds the
backend database, starts both applications, and runs Playwright. It checks out
matching frontend and backend branches when available, otherwise their default
branches.

The [secret scanning workflow](.github/workflows/gitleaks.yml) scans pull
request commit patches with Gitleaks. Findings are redacted in the logs and
cause the job to fail.

## Project structure

- `tests/`: Playwright test cases.
- `pages/`: page objects used by the tests.
- `playwright.config.ts`: browser, reporter and base URL configuration.
- `docker-compose.yml`: local PostgreSQL test service.
- `playwright-report/` and `test-results/`: generated output, ignored by Git.
