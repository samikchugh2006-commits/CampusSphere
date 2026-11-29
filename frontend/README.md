# CampusSphere Web App

Responsive React/Vite client for the CampusSphere college event platform. It connects to the Express API through Vite's `/api` and `/uploads` development proxies.

## Run

```sh
npm install
npm run dev
```

By default, the Vite proxy targets `http://localhost:5000`. Set `VITE_API_BASE_URL` only when the API is hosted at a different base URL; the default is `/api/v1`.

Build and preview the production bundle:

```sh
npm run build
npm run preview
```

## Production deployment: Vercel

The `vercel.json` file configures the Vite build, `dist` output, and SPA fallback. Import the same GitHub repository into Vercel and set **Root Directory** to `frontend`. Use the Vite framework preset, install command `npm ci`, build command `npm run build`, and output directory `dist` (these are also in `vercel.json`).

Add this Vercel project environment variable for the **Production** environment (and Preview too only if its origins are added to the backend CORS allowlist):

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com/api/v1` |

Do not include a trailing slash. Vite embeds `VITE_` variables in browser code at build time; only put the public API base URL here, never database credentials or JWT secrets. Redeploy after changing environment variables. Add the exact Vercel origin, such as `https://campussphere.vercel.app`, to Render's `FRONTEND_ORIGINS` setting. For Vercel preview deployments, allowlist their exact origin(s) separately.

## Included flows

- Student and organizer account registration and sign-in; administrator sign-in.
- Student discovery, category filtering, registration management, and QR ticket display.
- Organizer event creation with image uploads, approval status, attendee lists, and ticket check-in.
- Administrator event approval and user role/access management.
