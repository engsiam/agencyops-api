# AgencyOps API

A production-shaped backend for a digital agency — clients, projects and tasks behind
JWT authentication and role-based access control.

**Stack:** Node.js · Express · TypeScript (strict) · MongoDB via Mongoose · zod validation ·
Swagger/OpenAPI · Jest + supertest · Docker

**Live demo:** https://agencyops-api-engsiams-projects.vercel.app · **Docs:** https://agencyops-api-engsiams-projects.vercel.app/api/docs

Built by **Md. Shohrab Hossain** · INFINISOFT TECHNOLOGY · [infinisoftech.com](https://infinisoftech.com) ·
[LinkedIn](https://www.linkedin.com/in/md-shohrab-hossain-dev) · [GitHub](https://github.com/engsiam)

## Why this exists

Agencies run on three things: who the client is, what project they bought, and which tasks
are due. AgencyOps models exactly that, with the access rules a real agency needs — a client
login that can only ever see its own projects, a team member who can move only their own
tasks, and managers who run delivery.

## Features

- **Auth** — bcrypt password hashing, 15-minute access JWT + 7-day refresh token, `/auth/me`
- **RBAC** — `admin` (everything), `manager` (clients/projects/tasks), `member` (read + own task status), `client` (own projects/tasks only; other records return 404, never leak)
- **REST design** — pagination, search, status/priority/assignee filtering, sorting on every list; one uniform `{ success, data }` envelope and `{ success:false, error }` failures
- **Validation** — zod schema on every write (422 with field-level messages); referential checks (`clientId`/`projectId` must exist)
- **Security** — helmet, CORS, rate limiting, password hashes never serialised
- **Docs** — Swagger UI at `/api/docs`, machine-readable spec at `/api/openapi.json`
- **Dashboard** — counts by status for clients/projects/tasks, scoped per role

## Demo accounts

| Role | Email | Password |
|---|---|---|
| admin | admin@agencyops.dev | Admin@123 |
| manager | manager@agencyops.dev | Manager@123 |
| member | member@agencyops.dev | Member@123 |
| client | client@agencyops.dev | Client@123 |

## Try it

```bash
curl -X POST https://agencyops-api-engsiams-projects.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@agencyops.dev","password":"Admin@123"}'

curl "https://agencyops-api-engsiams-projects.vercel.app/api/projects?status=in-progress" \
  -H "Authorization: Bearer <accessToken>"

curl -X POST https://agencyops-api-engsiams-projects.vercel.app/api/clients \
  -H "Authorization: Bearer <accessToken>" -H "Content-Type: application/json" \
  -d '{"name":"New Client","company":"New Co","email":"new@co.example","status":"lead"}'
```

## Architecture

```
src/
  app.ts               Express app: routes, CRUD factory, error envelope
  server.ts            HTTP entry point
  store.ts             Repository interface + MongoDB and in-memory implementations, seed data
  models/schemas.ts    Mongoose models (User, Client, Project, Task)
  middleware/auth.ts   JWT issue/verify, requireAuth, requireRole
  openapi.ts           OpenAPI 3 document served to Swagger UI
  landing.ts           Branded landing page at GET /
tests/api.test.ts      Jest + supertest suite (auth, RBAC, CRUD, validation, pagination)
```

**Data-layer note (honest):** every entity has a Mongoose model and, when `MONGODB_URI`
is set, all reads/writes go through MongoDB. The public live demo has no database account
behind it, so it runs the same repository interface on a seeded in-memory store — data
resets on cold start there. `docker compose up` runs the full MongoDB-backed version.

## Run locally

```bash
npm install
npm run dev          # in-memory demo mode on :4000
npm test             # test suite
docker compose up    # API + MongoDB, production-shaped
```

Environment: see `.env.example` (`PORT`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `MONGODB_URI`).

## License

MIT · © 2026 Md. Shohrab Hossain
