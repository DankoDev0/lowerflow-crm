# LowerFlow CRM

LowerFlow CRM is a small CRM for collecting requests from a landing page and processing them in a manager panel.

I made it as a fullstack portfolio project: a native Node.js server, PostgreSQL with Prisma, and a simple vanilla JavaScript frontend.

## Preview

![Landing page](docs/screenshots/landing.png)
![Dashboard](docs/screenshots/dashboard.png)
![Lead details](docs/screenshots/leads.png)
![Integrations](docs/screenshots/integrations.png)

## Stack

- Node.js native HTTP server
- Vanilla JavaScript
- HTML and CSS
- PostgreSQL
- Prisma ORM
- Token-based authentication

## Requirements

- Node.js 18 or newer
- Docker for local PostgreSQL

## Features

- Public lead form
- Login for managers
- Dashboard with lead metrics
- Lead table with search, filters and sorting
- Lead details with status updates, comments and activity history
- Manual lead creation
- Incoming request logs
- Webhook management
- Outgoing webhook logs
- Responsive layout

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

Development mode:

```bash
npm run dev
```

## Local PostgreSQL

Local PostgreSQL can be started with Docker:

```bash
docker compose up -d
```

Prepare the database:

```bash
npm run db:migrate
npm run db:seed
```

Open Prisma Studio:

```bash
npm run db:studio
```

## Environment

Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

Variables:

```text
PORT=3000
TOKEN_SECRET=change-this-secret-in-production
DATABASE_URL="postgresql://lowerflow:lowerflow@localhost:5432/lowerflow?schema=public"
```

## Checks

```bash
npm run check
npm test
```

`npm test` needs a running PostgreSQL database. It can use `DATABASE_URL` from `.env`, or a separate test URL:

```bash
TEST_DATABASE_URL="postgresql://lowerflow:lowerflow@localhost:5432/lowerflow?schema=public" npm test
```

GitHub Actions runs the same checks with a PostgreSQL service.

## API

Endpoint examples are in [docs/API.md](docs/API.md).

## Live Demo

Deployment notes are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The basic setup is a Node.js web service, PostgreSQL, and `npm run db:deploy` before start.

## Project Structure

```text
index.js           app entry point
src/server.js      HTTP server, API routes and static files
src/auth.js        password hashing and token helpers
src/db.js          Prisma client lifecycle
src/storage.js     Prisma data access helpers
prisma/            schema, migrations and seed data
docs/API.md        API endpoint reference
docs/DEPLOYMENT.md deployment notes
docs/SCREENSHOTS.md screenshot guide
.github/workflows/ci.yml CI checks
tests/             API smoke tests
public/index.html  frontend shell
public/app.js      CRM frontend logic
public/styles.css  responsive UI styles
```

## Notes

- Data is stored in PostgreSQL through Prisma.
- The frontend is plain JavaScript, so the project is easy to open and read.
- Webhook endpoints are managed from the CRM interface.

## Screenshots

Screenshots used in the preview:

- Landing page
- Dashboard
- Lead details
- Integrations

Files are stored in `docs/screenshots/`.

```md
![Dashboard](docs/screenshots/dashboard.png)
```

## Next Steps

- Move frontend to React + TypeScript when the UI grows.
- Add Swagger docs for API routes.
- Add role-based access control for managers and admins.
