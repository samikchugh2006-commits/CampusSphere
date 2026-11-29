# CampusSphere

CampusSphere is a college event management platform for students, event organizers, and administrators. This backend provides the versioned REST API, MongoDB persistence, JWT authentication, event approvals, registrations, QR tickets, and role-scoped management.

## Technology

Node.js, Express 5, MongoDB Atlas, Mongoose, JWT, bcrypt, express-validator, Helmet, Multer, QRCode, Jest, and Supertest. The frontend is a separate React/Vite app in `../frontend`.

## Features

- Student and organizer registration, login, JWT-protected sessions, and admin login.
- Role-protected student, organizer, and admin APIs.
- Event creation, image upload, editing, deletion, public discovery, and admin approval.
- MongoDB-backed registrations with deadline/capacity checks and duplicate prevention.
- Unique QR tickets, attendee lists, and single-use organizer check-in.
- Role-specific dashboard statistics and admin user management.
- Request logging, security headers, CORS, validation, standard errors, and health checks.

## Setup

Use Node.js 18 or later and a MongoDB Atlas database. From this directory, install the backend dependencies:

```sh
npm install
```

Set the following in your local environment or a local `.env` file. Do not commit secrets.

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection URI |
| `JWT_SECRET` | Yes | Long, random signing secret for JWTs |
| `PORT` | No | API port; defaults to `5000` |
| `FRONTEND_ORIGINS` | No | Comma-separated allowed browser origins; defaults to `http://localhost:5173` outside production. `FRONTEND_ORIGIN` remains supported for compatibility. |
| `MONGO_SERVER_SELECTION_TIMEOUT_MS` | No | Database connection timeout; defaults to `10000` |

The server opens its HTTP listener only after MongoDB connects successfully.

Create the first administrator using a secure password supplied through your environment (minimum 12 characters):

```sh
npm run create:admin
```

This command reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME`, creates one admin account, and never prints the password. It refuses to overwrite an existing account.

For a ready-to-browse student demo, first register an organizer account, set `DEMO_ORGANIZER_EMAIL` to that account's email, then run `npm run seed:demo`. It adds three upcoming published events to MongoDB and skips titles already seeded for that organizer.

## Run

Start the API in development mode:

```sh
npm run dev
```

Or use `npm start` for a regular start. Uploaded event images are stored in the backend `uploads/` directory and served from `/uploads`.

From `../frontend`, run `npm install` once and then `npm run dev`. Vite proxies `/api` and `/uploads` to `http://localhost:5000`.

## Test

```sh
npm test
```

The Jest/Supertest health and request validation tests do not require a live database. To exercise registration, event, approval, and check-in flows end to end, run the API with MongoDB configured and use the web app with student and organizer accounts.

## Implemented API

All versioned routes use `/api/v1`.

| Area | Routes |
| --- | --- |
| Health | `GET /health`, `GET /health/db` |
| Authentication | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Events | `GET /events`, `GET /events/:id`, `GET /events/mine`, `POST /events`, `PATCH /events/:id`, `DELETE /events/:id`, `GET /events/:id/attendees` |
| Registration and tickets | `GET /registrations/mine`, `POST /registrations/:eventId`, `DELETE /registrations/:eventId`, `POST /registrations/check-in` |
| Dashboard | `GET /dashboard/summary` |
| Administration | `GET /events/admin/all`, `PATCH /events/:id/review`, `GET /admin/users`, `PATCH /admin/users/:id` |

The compatibility endpoint `GET /api/health` is retained. No separate API specification is published; this list covers routes implemented in the app.

## Production deployment: Render API + MongoDB Atlas

The Render Blueprint is in `render.yaml`. It assumes the Git repository contains both `backend/` and `frontend/`; when creating a Blueprint, select `backend/render.yaml`. It configures a Node web service, `npm ci`, `npm start`, the API health check, and a persistent disk mounted at `/var/data` for uploaded event images. The service is configured for Singapore; choose the same available region as the Atlas cluster, or the nearest one, if your database is elsewhere.

The Blueprint uses Render's paid `starter` service plan because Render persistent disks are not available to Free web services. This is necessary with the current local image-upload implementation: without persistent storage, uploads are lost on service restarts or deploys. The one-instance disk also means the service cannot be scaled horizontally until image storage moves to shared object storage.

### Render settings

If you create the service manually instead of using the Blueprint, connect the repository and set:

| Setting | Value |
| --- | --- |
| Service type | Web Service |
| Root Directory | `backend` |
| Runtime | Node |
| Region | Same/nearest available region to MongoDB Atlas (Blueprint defaults to Singapore) |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/api/v1/health` |
| Plan | Paid plan if retaining uploaded images on a persistent disk |
| Disk mount path | `/var/data` |
| Disk size | `1 GB` to start; increase as uploaded images require |

Set these Render environment variables in the service's Environment page. Never put secret values in `render.yaml` or GitHub.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | Existing Atlas application connection string, including the database name; store as a secret |
| `JWT_SECRET` | Generate a unique, high-entropy secret; Render Blueprint generates one |
| `FRONTEND_ORIGINS` | Exact Vercel production origin(s), comma-separated if using multiple domains; no trailing slash |
| `UPLOAD_DIR` | `/var/data/uploads` |
| `MONGO_SERVER_SELECTION_TIMEOUT_MS` | `15000` (Blueprint default) |

Render supplies `PORT` automatically; the server binds to it. Do not set a fixed port for the deployed service.

### MongoDB Atlas access

Keep the existing Atlas cluster and database. Use a dedicated Atlas database user with only the privileges this app needs. In Atlas Network Access, add the outbound IP CIDR ranges shown for this Render service and region (Render dashboard: service → Connect → Outbound). Do not leave `0.0.0.0/0` as the production allowlist. Render may use any address in its displayed shared ranges; use dedicated outbound IPs if your plan supports them and you require a smaller fixed allowlist. Ensure the Atlas cluster is running and reachable from that region.

### Deploy order

1. Push the project to GitHub with both app folders and the ignore rules committed.
2. Create the Render Blueprint from `backend/render.yaml`, enter the existing `MONGO_URI`, and provide the Vercel origin for `FRONTEND_ORIGINS`. If the Vercel domain is not known yet, deploy the API first and update `FRONTEND_ORIGINS` after Vercel creates the domain.
3. Add the Render outbound CIDR ranges to Atlas Network Access and wait for the Render health check to pass. Test `https://<render-service>.onrender.com/api/v1/health` and `/api/v1/health/db`.
4. Create the Vercel project with `frontend/` as its Root Directory. Set `VITE_API_BASE_URL` to `https://<render-service>.onrender.com/api/v1`, deploy, then add the final Vercel origin to `FRONTEND_ORIGINS` in Render and redeploy the backend.
5. Create the administrator using `ADMIN_EMAIL` and `ADMIN_PASSWORD` in a secure local environment connected to the production database, then run `npm run create:admin` from the backend folder. Do not add these values to the repository or frontend settings.

The API is not considered deployed until both hosted health endpoints respond successfully and a browser request from the deployed Vercel origin can call the Render API.
