# BloodConnect API

BloodConnect is a REST API for coordinating blood donations among hospitals, staff members, and donors. It is built with Express 5, TypeScript, Prisma 7, and PostgreSQL.

## Features

- Donor registration and login
- Staff member creation, login, roles, and account status management
- Hospital creation, listing, lookup, and editing
- One hospital inventory containing 8 blood groups × 4 blood components
- Blood request creation, listing, lookup, and donor appointment booking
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

Create a `.env` file in the project root before starting Docker Compose:

```dotenv
POSTGRES_USER=bloodconnect
POSTGRES_PASSWORD=change-this-to-a-strong-password
POSTGRES_DB=bloodconnect
DATABASE_URL=postgresql://bloodconnect:change-this-to-a-strong-password@localhost:5433/bloodconnect
JWT_SECRET=change-this-to-a-long-random-secret
SEED_PASSWORD=replace-with-a-development-only-password
```

Replace the example secrets before running the application. Keep the database password URL-safe (letters, numbers, and hyphens) so it can be used in `DATABASE_URL` without URL encoding.

- `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` configure PostgreSQL.
- `DATABASE_URL` is the connection string for Prisma when running commands or the API directly on your computer. Compose gives the API its own connection string using the database's internal container address.
- `JWT_SECRET` is required for authentication.
- `SEED_PASSWORD` is optional and used only by the development seed script.

Never commit real credentials or `.env` files.

## Local Setup

### Run the complete application in Docker

From the project root, build and start the API and PostgreSQL as separate containers in the same Docker Compose application. With pnpm installed, run:

```powershell
pnpm docker:up
```

This runs `docker compose up -d --build`. You can also run that Docker command directly; Docker Compose must be installed either way.

On first startup, PostgreSQL initializes its data directory. After PostgreSQL is healthy, the API container applies all pending Prisma migrations and starts.

- API: `http://localhost:4000`
- PostgreSQL from your computer: `localhost:5433`
- PostgreSQL from the API container: `postgres:5432`
- Persistent database volume: `postgres_data`

Useful commands:

```powershell
docker compose ps
docker compose logs -f api
docker compose down
```

`docker compose down` stops and removes the container but keeps the database volume. To also permanently delete the database data, run:

```powershell
docker compose down -v
```

### Run the API from source

You can run the API on your computer while keeping PostgreSQL in Docker. Start the database and install the project dependencies:

```powershell
docker compose up -d postgres
pnpm install
```

In the same PowerShell terminal, configure the local connection, apply migrations if needed, and start the development server:

```powershell
$env:DATABASE_URL = "postgresql://bloodconnect:your-password@localhost:5433/bloodconnect"
$env:PORT = "4001"
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm dev
```

In this mode, the API running from source is at `http://localhost:4001`. Use the same `POSTGRES_PASSWORD` value from `.env` in `DATABASE_URL`.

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

## Swagger UI

When the API is running, open:

- Swagger UI: `http://localhost:4000/docs`
- Raw OpenAPI document: `http://localhost:4000/openapi.json`

If running from source with `PORT=4001`, use port `4001`. In Swagger UI, use **Authorize** and enter a JWT obtained from `/staff/login` or `/donors/login` to try protected endpoints. The OpenAPI specification is maintained in `src/config/openapi.ts`.

## Docker Deployment

Docker Compose builds a dedicated `bloodconnect-api` image and runs it separately from the `postgres:17-bookworm` database image. The API applies pending Prisma migrations before starting. Set strong `POSTGRES_PASSWORD` and `JWT_SECRET` values in `.env`, and restrict access to the exposed PostgreSQL port (`5433`) in production. The named database volume preserves data when the database container is recreated. Do not use the development seed data in production.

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
- `donor.three@bloodconnect.local`
- `donor.four@bloodconnect.local`

The sample dataset includes four blood requests, verified and pending donors, three upcoming appointment options, and two scheduled donations booked into the same option.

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
| `PUT` | `/staff/status/:action/:id` | Staff + `HOSPITAL_ADMIN` | Change status (`suspend`, `activate`, or `inactivate`) |
| `PATCH` | `/staff/role/:role/:id` | Public for `admin`; staff + `HOSPITAL_ADMIN` otherwise | Change role (`admin`, `verifier`, or `coordinator`) |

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

Every hospital automatically receives an inventory. Hospital inventory entries cover every blood group and blood component with zero units initially.

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/hospitals/:id/inventory` | Public | Get all blood-group/component stock rows |
| `POST` | `/hospitals/:id/inventory/adjust` | Staff + `HOSPITAL_ADMIN` | Add, remove, reserve, or release units |

Inventory adjustment example:

```json
{
  "bloodGroup": "O_POSITIVE",
  "component": "RED_CELLS",
  "units": 4,
  "operation": "ADD"
}
```

Supported operations are `ADD`, `REMOVE`, `RESERVE`, and `RELEASE`.

### Blood Requests

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/requests` | Public | List blood requests with linked donor candidates |
| `GET` | `/requests/:id/appointments` | Public | List upcoming appointment options with remaining capacity |
| `GET` | `/requests/:id` | Public | Get a blood request with linked donor candidates |
| `POST` | `/requests/appointments` | Hospital staff | Offer a future appointment time with a booking capacity |
| `POST` | `/requests/new` | Hospital staff | Create a request for the staff member's hospital |
| `POST` | `/requests/:id/accept` | Verified donor | Accept a compatible request and book an appointment |
| `PATCH` | `/requests/edit/:id` | Hospital staff | Edit a pending or coordinating request at their hospital |
| `PATCH` | `/requests/:id/:status` | Hospital staff | Advance or cancel a request at their hospital |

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

Hospital staff offer an appointment time with `POST /requests/appointments`:

```json
{
  "startsAt": "2026-12-10T09:00:00.000Z",
  "capacity": 3
}
```

`capacity` is a positive integer and defaults to `1`. Appointment options returned by `GET /requests/:id/appointments` include `capacity`, `bookedCount`, and `availableCapacity`; full options are omitted. Donors can select an option with remaining capacity to accept and book:

```json
{
  "appointmentSlotId": "00000000-0000-0000-0000-000000000000"
}
```

Request list and lookup responses include candidate donor IDs, names, blood groups, and verification statuses, but not donor credentials or contact details.

Request creation, editing, and status changes require a staff bearer token. Staff can only change requests belonging to their hospital. Status transitions are `PENDING` → `COORDINATING` → `SCHEDULED` → `FULFILLED`; any non-terminal request can instead be moved to `CANCELLED`. `FULFILLED` and `CANCELLED` requests are terminal. Requests can only be edited while `PENDING` or `COORDINATING`. The API returns nullable `pendingAt`, `coordinatingAt`, `scheduledAt`, `fulfilledAt`, and `cancelledAt` timestamps, setting each when the request enters that status.

Hospital staff can offer future appointment options for their hospital. Donors can list upcoming options for an open request, then accept the request by selecting an option. Acceptance requires a verified donor blood group matching the request and creates a scheduled donation linked to both the request and appointment option. A slot cannot be booked beyond its capacity; a donor can book a given request only once. Donors can view their booking and appointment time through their donation history.

### Donations

All donation routes require a bearer token. Donors can view only their own donation history. Staff can view donations at their hospital.

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/donations` | Authenticated | List the caller's donations or the caller's hospital donations |
| `GET` | `/donations/:id` | Authenticated | Get a donation within the caller's scope |
| `POST` | `/donations/new` | Hospital staff | Record a scheduled whole-blood donation |
| `POST` | `/donations/edit/:id` | Hospital staff | Edit scheduled donation details |
| `PATCH` | `/donations/:id/status` | Hospital staff; verifier/admin for verification or rejection | Advance the donation lifecycle |

Donation creation requires a verified donor blood group:

```json
{
  "donorId": "00000000-0000-0000-0000-000000000000",
  "requestId": "00000000-0000-0000-0000-000000000000"
}
```

`requestId` is optional. Donations start as `SCHEDULED`; staff can mark them `COLLECTED`, then a medical verifier or hospital administrator can mark them `VERIFIED` or `REJECTED`. A collected donation can be marked `EXPIRED` if its expiry date has passed. Set a future `expiresAt` before verification. Verification and the matching hospital inventory increment happen atomically, so a donation cannot add stock more than once. Scheduled or collected donations can be edited before verification. Donations expose nullable `scheduledAt`, `collectedAt`, `verifiedAt`, `rejectedAt`, and `expiredAt` timestamps; each is recorded when the donation enters that status.

## Data Model

- `Hospital`: name, city, contact phone, required one-to-one inventory, staff, and blood requests
- `AppointmentSlot`: future appointment option offered by a hospital, with a maximum booking capacity
- `StaffMember`: identity, credentials, hospital, role, and account status
- `Donor`: identity, credentials, contact details, blood group, verification status, and account status
- `BloodRequest`: patient name, blood group, unit count, hospital, deadline, status, status timestamps, and candidate donors
- `Donation`: donor, hospital, optional blood request and appointment option, blood group, processed component, unit count, lifecycle status, and nullable status timestamps (`scheduledAt`, `collectedAt`, `verifiedAt`, `rejectedAt`, `expiredAt`)

Existing blood-request and donation records keep null status timestamps because their prior transitions were not stored.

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
- Verified donations are added to aggregate hospital inventory; inventory lot-level expiry and recall tracking is not implemented.
- The seed script creates sample accounts and a known development password. Do not use the seed data in production.
- The donor edit and delete routes use owner/admin middleware without a preceding `auth` middleware, so they do not currently establish a valid session by themselves.
- Several staff edit/status/role operations are routed without authentication or authorization where comments show middleware was disabled.
