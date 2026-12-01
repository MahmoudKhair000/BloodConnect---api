# BloodConnect API

BloodConnect is a REST API for coordinating blood donations among hospitals, staff members, and donors. It is built with Express 5, TypeScript, Prisma 7, and PostgreSQL.

## Features

- Donor registration and login
- Staff member creation, login, roles, and account status management
- Hospital creation, listing, lookup, and editing
- Blood request creation, listing, and lookup
- JWT bearer authentication for protected routes
- Password hashing with bcrypt
- PostgreSQL database migrations and Prisma Studio

## Technology

| Component | Technology |
| --- | --- |
| Runtime | Node.js |
| Language | TypeScript |
| HTTP framework | Express 5 |
| ORM | Prisma 7 |
| Database | PostgreSQL 17 |
| PostgreSQL driver | `@prisma/adapter-pg` |
| Authentication | JSON Web Tokens and bcrypt |
| Package manager | pnpm |
| Local database | Docker Compose |

## Requirements

- Node.js 20 or newer
- pnpm 11
- Docker and Docker Compose, or an existing PostgreSQL database

## Configuration

Create `.env` in the project root.

```dotenv
POSTGRES_USER=bloodconnect
POSTGRES_PASSWORD=replace-with-a-secure-password
POSTGRES_DB=bloodconnect
DATABASE_URL=postgresql://bloodconnect:replace-with-a-secure-password@localhost:5433/bloodconnect
JWT_SECRET=replace-with-a-long-random-secret
SEED_PASSWORD=replace-with-a-development-only-password
```

- `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` configure the Docker PostgreSQL container.
- `DATABASE_URL` is required by both the Prisma configuration and the running application.
- `JWT_SECRET` is required for staff and donor login and for authentication middleware.
- `SEED_PASSWORD` is optional and is used only by the development seed script.

Never commit real credentials or `.env` files.

## Local Setup

1. Install dependencies:

```powershell
pnpm install
```

2. Start PostgreSQL:

```powershell
docker compose up -d postgres
```

PostgreSQL is exposed on host port `5433`. Docker Compose uses the `postgres_data` volume to persist database data.

3. Generate the Prisma client and apply migrations:

```powershell
pnpm prisma:generate
pnpm prisma:migrate
```

4. Start the API:

```powershell
pnpm dev
```

The server listens at `http://localhost:4000` by default. Set `PORT` to override it.

To stop the database:

```powershell
docker compose down
```

To stop it and delete all persisted database data:

```powershell
docker compose down -v
```

## Build and Run

Development:

```powershell
pnpm dev
```

Production-style build and run:

```powershell
pnpm build
pnpm start
```

## Docker Deployment

Build and run the API image:

```powershell
docker build -t bloodconnect-api .
docker run --rm -p 4000:4000 -e PORT=4000 -e "DATABASE_URL=postgresql://user:password@host:5432/database" -e "JWT_SECRET=replace-with-a-secure-secret" bloodconnect-api
```

In Northflank, configure the service to use the repository's `Dockerfile`, provide `DATABASE_URL` and `JWT_SECRET` as secrets/environment variables, and expose the same port configured in `PORT` (default `4000`). The image does not include a database; connect it to a PostgreSQL service and apply schema migrations before starting the API:

```powershell
$env:DATABASE_URL = "postgresql://user:password@host:5432/database"
pnpm exec prisma migrate deploy
```

Do not use the development seed data in production.

The build outputs JavaScript to `dist/`; `pnpm start` runs `dist/server.js`.

## Database Commands

| Command | Purpose |
| --- | --- |
| `pnpm prisma:generate` | Generate the Prisma client in `src/generated/prisma` |
| `pnpm prisma:migrate` | Create and apply a development migration |
| `pnpm prisma:studio` | Open Prisma Studio |
| `pnpm prisma:reset` | Reset the database and reapply migrations |
| `pnpm prisma:seed` | Insert or update the sample development dataset using `tsx` |

The seed script is idempotent and uses fixed IDs for repeatable seeding. Set `SEED_PASSWORD` in `.env` to choose the password for all sample accounts; otherwise it uses `Password123!`.

```powershell
pnpm prisma:seed
```

For development only, the seed creates:

- `admin@bloodconnect.local` (`HOSPITAL_ADMIN`)
- `coordinator@bloodconnect.local` (`COORDINATOR`)
- `verifier@bloodconnect.local` (`MEDICAL_VERIFIER`)
- `donor.one@bloodconnect.local`
- `donor.two@bloodconnect.local`

Use `prisma migrate deploy` separately when applying existing migrations in a deployment environment:

```powershell
pnpm exec prisma migrate deploy
```

## API Overview

Send JSON request bodies with:

```text
Content-Type: application/json
```

Successful list and lookup controllers generally return:

```json
{
  "ok": true,
  "message": "Description",
  "data": {}
}
```

Error responses generally use:

```json
{
  "ok": false,
  "message": "Description"
}
```

No `/auth` route group is mounted. Authentication is handled directly by staff and donor login routes.

### Authentication

Include a returned JWT in protected requests:

```text
Authorization: Bearer <token>
```

JWTs identify either a `staffMember` or a `donor`. Staff and donor logins currently issue tokens with one-hour and three-hour lifetimes respectively.

Protected donor operations require the authenticated donor to own the requested donor ID. Staff account administration routes require a staff JWT and, where indicated, the `HOSPITAL_ADMIN` role.

### Staff

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/staff` | Public in current routing | List staff |
| `GET` | `/staff/hospital/:hid` | Public in current routing | List staff for a hospital |
| `GET` | `/staff/member/:id` | Public in current routing | Get a staff member |
| `POST` | `/staff/login` | Public | Authenticate a staff member |
| `POST` | `/staff/new` | Staff + `HOSPITAL_ADMIN` | Create a staff member |
| `POST` | `/staff/edit/:id` | Public in current routing | Edit a staff member |
| `PUT` | `/staff/status/suspend/:id` | Staff + `HOSPITAL_ADMIN` | Suspend a staff account |
| `PUT` | `/staff/status/activate/:id` | Staff + `HOSPITAL_ADMIN` | Activate a staff account |
| `PUT` | `/staff/status/inactivate/:id` | Staff + `HOSPITAL_ADMIN` | Inactivate a staff account |
| `PATCH` | `/staff/role/admin/:id` | Public in current routing | Change a staff role to `HOSPITAL_ADMIN` |
| `PATCH` | `/staff/role/verifier/:id` | Staff + `HOSPITAL_ADMIN` | Change a staff role to `MEDICAL_VERIFIER` |
| `PATCH` | `/staff/role/coordinator/:id` | Staff + `HOSPITAL_ADMIN` | Change a staff role to `COORDINATOR` |

Staff creation example:

```json
{
  "firstName": "Alex",
  "lastName": "Morgan",
  "email": "alex.morgan@example.com",
  "password": "replace-with-a-secure-password",
  "hospitalId": "00000000-0000-0000-0000-000000000000",
  "role": "COORDINATOR"
}
```

Staff creation rejects the `HOSPITAL_ADMIN` role. Staff roles can be changed by the dedicated role endpoints.

### Donors

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/donors` | Authenticated | List donors |
| `GET` | `/donors/:id` | Authenticated | Get a donor |
| `POST` | `/donors/new` | Public | Register a donor |
| `POST` | `/donors/login` | Public | Authenticate a donor |
| `POST` | `/donors/edit/:id` | Owner middleware; authentication is not attached by the route | Update a donor |
| `DELETE` | `/donors/:id` | Owner/admin middleware; authentication is not attached by the route | Delegates to the donor edit controller |

Donor registration example:

```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "email": "jane.doe@example.com",
  "password": "replace-with-a-secure-password",
  "contactPhone": "+1234567890",
  "bloodGroup": "O_POSITIVE"
}
```

Login example:

```json
{
  "email": "jane.doe@example.com",
  "password": "replace-with-a-secure-password"
}
```

A donor login response contains the user and a `token` field.

### Hospitals

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/hospitals` | Public | List hospitals |
| `GET` | `/hospitals/:id` | Public | Get a hospital |
| `POST` | `/hospitals/new` | Public | Create a hospital |
| `POST` | `/hospitals/edit/:id` | Staff + `HOSPITAL_ADMIN` | Update a hospital |

Hospital creation example:

```json
{
  "name": "Central Blood Center",
  "city": "Example City",
  "contactPhone": "+1234567890"
}
```

### Blood Requests

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/requests` | Public | List blood requests with linked donor candidates |
| `GET` | `/requests/:id` | Public | Get a blood request with linked donor candidates |
| `POST` | `/requests/new` | Public | Create a blood request |

Blood request creation example:

```json
{
  "patientName": "Example Patient",
  "bloodGroup": "A_POSITIVE",
  "units": 2,
  "hospitalId": "00000000-0000-0000-0000-000000000000",
  "requiredBy": "2026-12-01T12:00:00.000Z"
}
```

Request list and lookup responses include candidate donor IDs, names, blood groups, and verification statuses, but not donor credentials or contact details. The `/donations` route is mounted, but its router currently has no endpoints.

## Data Model

- `Hospital`: name, city, contact phone, staff, and blood requests
- `StaffMember`: identity, credentials, hospital, role, and account status
- `Donor`: identity, credentials, contact details, blood group, verification status, and account status
- `BloodRequest`: patient name, blood group, unit count, hospital, deadline, status, and candidate donors
- `Donation`: a donor, blood request, donated unit count, and donation date

### Blood Groups

```text
A_POSITIVE  A_NEGATIVE
B_POSITIVE  B_NEGATIVE
AB_POSITIVE AB_NEGATIVE
O_POSITIVE  O_NEGATIVE
```

### Staff Roles

```text
COORDINATOR
MEDICAL_VERIFIER
HOSPITAL_ADMIN
```

### Account Statuses

```text
ACTIVE
INACTIVE
SUSPENDED
```

### Donor Verification Statuses

```text
UNVERIFIED
PENDING
VERIFIED
REJECTED
```

### Blood Request Statuses

```text
PENDING
COORDINATING
SCHEDULED
FULFILLED
CANCELLED
```

## Project Structure

```text
src/
  app.ts                 Express app and route mounting
  server.ts              HTTP server entry point
  config/                Environment configuration
  controllers/           Request handlers
  generated/prisma/      Generated Prisma client
  lib/                   Prisma client setup
  middlewares/           Authentication and authorization middleware
  routes/                Express route definitions
  scripts/               Database utility scripts
  services/              Domain services
  utils/                 Shared utilities
prisma/
  schema.prisma          Prisma data model
  migrations/            PostgreSQL migrations
compose.yaml             PostgreSQL development service
prisma7.config.ts        Prisma datasource configuration
```

## Current Implementation Notes

- The API server listens on `PORT`, defaulting to `4000`.
- CORS middleware is present only as commented-out code.
- Password hashes and JWT secrets must not be committed.
- The `/donations` router has no registered endpoints.
- The seed script creates sample accounts and a known development password. Do not use the seed data in production.
- The donor edit and delete routes use owner/admin middleware without a preceding `auth` middleware, so they do not currently establish a valid session by themselves.
- Several staff edit/status/role operations are routed without authentication or authorization where comments show middleware was disabled.
