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
to the backend. Set a local test `CSRF_SECRET` for the frontend. Then, from
the harness directory, run:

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

## Stripe sandbox end-to-end tests

The real Stripe tests are opt-in and are skipped in the normal test run and
current GitHub Actions workflow. They cover the hosted sandbox checkout,
cancellation and basket recovery, resumption from another tab, and a successful
test-card payment confirmed through the webhook. A separate test hides an item
in an unpaid checkout and checks cancellation, stock and basket restoration,
the customer notice, and rejection of a forged add. They do not test Apple Pay,
Klarna or other payment methods.

Run them only against a dedicated test database and Stripe sandbox, with Stripe
checkout enabled in both applications and the Stripe CLI forwarding sandbox
webhooks to the frontend. Create a dedicated in-stock test product and provide
its ID; a successful payment consumes one unit of its stock. Also provide a
second, distinct in-stock product and an administrator account dedicated to
testing. The visibility test hides that product and attempts to restore it even
on failure; verify and restore its visibility manually if cleanup fails. The
tests create customers and orders and do not delete them. If a test fails during checkout, a
reservation may remain open until it is cancelled or expires.
The command below runs Chromium in headed mode and requires a graphical
desktop. Stripe verification or network issues may still prevent the hosted
payment from completing; the test fails rather than bypassing verification.

```sh
BASE_URL=http://localhost:3101 STRIPE_E2E=1 STRIPE_E2E_PRODUCT_ID=123 \
  STRIPE_E2E_HIDDEN_PRODUCT_ID=124 STRIPE_E2E_ADMIN_EMAIL="$TEST_ADMIN_EMAIL" \
  STRIPE_E2E_ADMIN_PASSWORD="$TEST_ADMIN_PASSWORD" \
  npx playwright test tests/stripe-checkout.spec.ts --workers=1 --headed
```

Replace the product IDs and URL with those in your dedicated test environment.

Forward the required events to the frontend webhook endpoint, replacing the
port with the frontend's port:

```sh
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to localhost:3101/stripe/webhook
```

The tests verify that Stripe returns a test-mode session before entering the
published Stripe test card. Never use real card details. Traces, screenshots
and videos are disabled for these tests. Failure reports can still contain
sandbox checkout details, so restrict access to them.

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
