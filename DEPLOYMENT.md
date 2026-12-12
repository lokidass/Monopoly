# Deployment

This app has two parts:

- **Frontend**: React + Vite (static files in `dist/`).
- **Game server**: Express + Socket.IO in `server/` (keeps rooms in memory and must run as one long-lived process).

Vercel only builds and serves the static frontend. It does **not** run the Express/Socket.IO server, so the UI stays on "Connecting..." forever. The server needs to be hosted somewhere that supports long-running WebSocket connections (Render, Railway, Fly.io, a VPS, etc.).

## Option 1 (recommended): Frontend on Vercel, server on Render

### 1. Deploy the game server to Render

1. Push this repo to GitHub.
2. In Render, choose **New > Blueprint** and select this repo (it uses `render.yaml`).
   Or create a **Web Service** manually with:
   - Build command: `npm ci --include=dev && npm run build`
   - Start command: `npm start`
   - Health check path: `/api/rooms`
3. Wait for the deploy and copy the public URL, e.g. `https://dominion-game.onrender.com`.
4. Open `https://dominion-game.onrender.com/api/rooms` — it should return `[]`. That confirms the server is up.

> The free Render plan spins the service down after inactivity. The first connection can take ~30-60 seconds while it wakes up; the client retries automatically. Use a paid instance if you want it always warm.

### 2. Point Vercel at the game server

1. In the Vercel project: **Settings > Environment Variables**.
2. Add:
   - Name: `VITE_SERVER_URL`
   - Value: the Render URL, e.g. `https://dominion-game.onrender.com` (no trailing slash)
3. **Redeploy** the project. Vite inlines `VITE_*` variables at build time, so the redeploy is required.

The client then connects directly to the Render server. The server already sends `Access-Control-Allow-Origin: *`, so cross-origin Socket.IO works.

## Option 2: Host everything on Render

1. Create the Render web service as described above.
2. Because `server/index.ts` serves `dist/` when it exists, the same service hosts the UI and the Socket.IO server.
3. Don't set `VITE_SERVER_URL`; the client connects to the same origin.
4. Open the Render URL directly (no Vercel needed).

## Local development

No changes needed:

```bash
npm install
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/socket.io` and `/api` to the server on `http://localhost:3001`.

## Troubleshooting

- **Still says "Connecting..." after deploying**: confirm the server URL opens in a browser (`/api/rooms`), and that `VITE_SERVER_URL` was set **before** the last Vercel build.
- **`vite` variables are not secret**: `VITE_SERVER_URL` is public by design; never put secrets in `VITE_*` variables.
- **More than one server instance**: rooms are stored in memory, so the server must run as a single instance. Don't scale it to multiple instances without adding a shared adapter (e.g. Redis).
