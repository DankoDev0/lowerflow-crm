# LowerFlow CRM

LowerFlow CRM is a fullstack pet project for collecting leads from a public landing page and processing them in a lightweight manager CRM.

The project is intentionally built without frontend frameworks and external runtime dependencies: Node.js serves the API and static files, while the client is written in vanilla JavaScript.

## Preview

![Landing page](docs/screenshots/landing.png)
![Dashboard](docs/screenshots/dashboard.png)
![Lead details](docs/screenshots/leads.png)
![Integrations](docs/screenshots/integrations.png)

## Tech Stack

- Node.js native HTTP server
- Vanilla JavaScript
- HTML and CSS
- PostgreSQL
- Prisma ORM
- Token-based authentication

## Requirements

- Node.js 18 or newer
- Docker, if you want to run PostgreSQL locally through `docker-compose.yml`

## Features

- Public landing page with a lead form.
- Manager CRM panel with authorization.
- Dashboard with basic metrics.
- Lead table with search, status filter and sorting.
- Lead card with status changes, comments and activity history.
- Manual lead creation.
- Incoming request logs.
- Webhook endpoint management with activation toggles.
- Outgoing webhook logs.
- Responsive layout for desktop, tablet and mobile.

## Demo Account

```text
email: demo@lowerflow.dev
password: demo1234
```

## Run locally

```bash
cp .env.example .env
npm install
docker compose up -d
npm run db:migrate
npm run db:seed
npm start
```

Open `http://localhost:3000`.

For development with automatic restart:

```bash
npm run dev
```

## Local PostgreSQL

The repository includes `docker-compose.yml` for local PostgreSQL:

```bash
docker compose up -d
```

Then prepare the database:

```bash
npm run db:migrate
npm run db:seed
```

Open Prisma Studio when you want to inspect data:

```bash
npm run db:studio
```

## Environment

Create `.env` from `.env.example` if you want to override defaults:

```bash
cp .env.example .env
```

Available variables:

```text
PORT=3000
TOKEN_SECRET=change-this-secret-in-production
DATABASE_URL="postgresql://lowerflow:lowerflow@localhost:5432/lowerflow?schema=public"
```

## Quality Check

```bash
npm run check
npm test
```

`npm test` requires a running PostgreSQL database. You can use either `DATABASE_URL` from `.env` or pass a dedicated test database:

```bash
TEST_DATABASE_URL="postgresql://lowerflow:lowerflow@localhost:5432/lowerflow?schema=public" npm test
```

The repository also includes a GitHub Actions workflow that runs checks and API smoke tests against a PostgreSQL service.

## API

See [docs/API.md](docs/API.md) for endpoint examples.

## Live Demo

Deployment notes are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The recommended flow is a Node.js web service plus PostgreSQL, with `npm run db:deploy` as the migration step.

## Project Structure

```text
index.js           application entry point
src/server.js      HTTP server, API routes and static files
src/auth.js        password hashing and token helpers
src/db.js          Prisma client lifecycle
src/storage.js     Prisma data access helpers
prisma/            schema, migrations and seed data
docs/API.md        API endpoint reference
docs/DEPLOYMENT.md live demo deployment notes
docs/SCREENSHOTS.md screenshot guide
.github/workflows/ci.yml GitHub Actions checks
tests/             API smoke tests
public/index.html  frontend shell
public/app.js      CRM frontend logic
public/styles.css  responsive UI styles
```

## Notes

- The app stores data in PostgreSQL through Prisma.
- The frontend is intentionally framework-free to keep the project easy to inspect.
- Webhook endpoints can be managed from the CRM interface, but no third-party messaging integration is bundled.

## Screenshots

Recommended screenshots for GitHub:

- Landing page with the public lead form.
- Dashboard after login.
- Lead list with the detail panel.
- Integrations page with webhook controls.

Put screenshots into `docs/screenshots/` and reference them from this README:

```md
![Dashboard](docs/screenshots/dashboard.png)
```

## Next Steps

- Move frontend to React + TypeScript when the UI grows.
- Add Swagger docs for API routes.
- Add role-based access control for managers and admins.
