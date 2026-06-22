# API Reference

Base URL for local development:

```text
http://localhost:3000
```

Authenticated endpoints require:

```text
Authorization: Bearer <token>
```

## Auth

### POST /api/auth/login

```json
{
  "email": "demo@lowerflow.dev",
  "password": "demo1234"
}
```

Returns a token and public user profile.

### POST /api/auth/register

```json
{
  "name": "Manager",
  "email": "manager@example.com",
  "password": "demo1234"
}
```

Creates a manager account and returns a token.

## Leads

### POST /api/public/leads

Public endpoint used by the landing page form.

```json
{
  "name": "Client Name",
  "company": "Company",
  "email": "client@example.com",
  "phone": "+7 900 000-00-00",
  "budget": 120000,
  "message": "Project details"
}
```

### GET /api/leads

Supports query parameters:

```text
search=client
status=new
sort=newest
```

### POST /api/leads

Creates a lead from the manager panel. Requires auth.

### GET /api/leads/:id

Returns a lead with comments and activity history. Requires auth.

### PATCH /api/leads/:id

Updates lead fields. Requires auth.

```json
{
  "status": "in_progress",
  "budget": 180000
}
```

## Dashboard And Logs

### GET /api/dashboard

Returns lead metrics, status distribution and latest leads. Requires auth.

### GET /api/logs

Returns recent incoming request logs and outgoing webhook logs. Requires auth.

## Webhooks

### GET /api/webhooks

Returns configured webhook endpoints. Requires auth.

### POST /api/webhooks

```json
{
  "name": "Automation",
  "url": "https://example.com/webhooks/lowerflow",
  "isActive": true
}
```

### PATCH /api/webhooks/:id

Updates webhook name, URL or active state. Requires auth.

```json
{
  "isActive": false
}
```

### DELETE /api/webhooks/:id

Deletes a webhook endpoint. Requires auth.
