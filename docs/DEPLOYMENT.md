# Deployment Guide

This project is a regular Node.js HTTP server with Prisma and PostgreSQL, so it can be deployed to platforms that support long-running Node.js services.

Render is a good first option for a live demo because it supports Node.js web services, PostgreSQL databases and pre-deploy commands.

Official references:

- Render guide for Node.js + Prisma + PostgreSQL: https://render.com/docs/deploy-prisma-orm
- Prisma guide for deploying to Render: https://www.prisma.io/docs/orm/prisma-client/deployment/traditional/deploy-to-render

## Render Setup

1. Push the repository to GitHub.

2. In Render, create a PostgreSQL database.

3. Copy the database internal connection string.

4. Create a new Web Service from the GitHub repository.

5. Set environment variables:

```text
DATABASE_URL=<your Render PostgreSQL internal connection string>
TOKEN_SECRET=<long random secret>
NODE_VERSION=20
```

6. Set build command:

```bash
npm install && npx prisma generate
```

7. Set pre-deploy command:

```bash
npm run db:deploy
```

8. Set start command:

```bash
npm start
```

9. After the first successful deploy, seed demo data once:

```bash
npm run db:seed
```

Render supports running commands through a service shell. If your hosting provider does not have a shell, run the seed locally with the production `DATABASE_URL` only if you are sure you are pointing to the right database.

## Production Notes

- Use `npm run db:deploy` in production, not `npm run db:migrate`.
- Keep `TOKEN_SECRET` private.
- Do not commit `.env`.
- For a public demo, periodically reset or clean the database if visitors can submit forms.
- Keep the demo account in README only if you want recruiters to enter the CRM without asking for credentials.
