# Deployment

## Vercel (full stack)

The app can run entirely on Vercel:

- **UI** — static Vite build in `dist/`.
- **Game server** — `api/socket-io.ts`, a Vercel Function that runs Socket.IO.
- **Shared state + realtime fan-out** — Upstash Redis (Vercel Marketplace).

Redis is required on Vercel because each WebSocket may be served by a different
function instance. Room state lives in Redis and Socket.IO uses the Redis adapter
to broadcast to every instance.

### 1. Create the Redis database

1. Open the Vercel project.
2. Go to **Storage** (or the **Marketplace**) and add **Upstash Redis**.
3. Create a free database and connect it to this project for **Production**,
   **Preview**, and **Development**.
4. The integration injects `REDIS_URL` (and `KV_URL`) into the project. The
   server reads `REDIS_URL` first, then `KV_URL`. You can confirm the names in
   **Settings > Environment Variables**.

### 2. Deploy

Push to GitHub and redeploy. If you previously set `VITE_SERVER_URL` for a
separate Render backend, **remove it** (or set it to an empty value) so the
client connects to the Vercel Socket.IO function instead. `vercel.json` already:

- installs dev dependencies before `vite build`;
- builds the static UI into `dist/`;
- gives `api/socket-io.ts` a 300-second maximum duration.

WebSockets require **Fluid Compute**. It is enabled by default for projects
created on or after April 23, 2025. For an older project, enable it under
**Settings > Functions**, then redeploy.

### 3. Verify

1. Open the Vercel URL. The home screen should no longer say
   **Command Server Offline**.
2. Create a room and open its invite link in a second browser/device.
3. `https://your-app.vercel.app/api/rooms` should return a JSON list.
4. If something fails, open the Vercel project's **Logs** and filter for the
   `api/socket-io` function.

### Vercel notes

- On the Hobby plan, a WebSocket connection can stay open for up to **5 minutes**.
  Socket.IO reconnects automatically, and the client rejoins the room from the
  `?room=` URL. Redis keeps the game state, so play resumes seamlessly.
- The client sends a small heartbeat while connected. This wakes suspended
  function instances so turn timers and bot turns keep progressing.
- The free Upstash tier has a daily command limit. For a group of friends this
  is usually enough; put the database in the same region as the functions to
  reduce latency.
- `REDIS_URL` is server-side only. Never add it to a `VITE_*` variable.

## Optional: frontend on Vercel, server on Render

The original split setup still works:

1. Deploy the repo to Render (Blueprint uses `render.yaml`).
2. Wait for the Render URL and open `<render-url>/api/rooms` to confirm it is up.
3. In Vercel, set `VITE_SERVER_URL` to the Render URL (no trailing slash) and
   redeploy. The client then connects to Render's default `/socket.io` path.

Because `VITE_SERVER_URL` is inlined at build time, changing it requires a new
Vercel deployment.

## Optional: everything on Render

Create the Render web service and open its URL directly. Do not set
`VITE_SERVER_URL`. With no `REDIS_URL`, the server keeps rooms in memory, which
is fine for a single Render instance (the free plan sleeps after inactivity and
loses in-memory rooms).

## Local development

```bash
npm install
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/socket.io` and `/api` to the
server on `http://localhost:3001`. Without `REDIS_URL`, rooms are kept in memory,
so no database is needed locally.

To exercise the Redis path locally, set `REDIS_URL` in the shell before starting:

```powershell
$env:REDIS_URL = "rediss://default:password@your-db.upstash.io:6379"
npm run dev
```

## Troubleshooting

- **Still "Command Server Offline" on Vercel**: check the function logs. If
  `REDIS_URL` is missing, `api/socket-io.ts` throws an explicit error. Connect
  the Upstash database, attach it to the environment you are viewing, and
  redeploy.
- **Works for one player, then rooms disappear or players desync**: the
  deployment is running more than one instance without Redis. Use the shared
  Redis store as described above.
- **Disconnects roughly every 5 minutes**: expected on Vercel Hobby; Socket.IO
  reconnects automatically.
- **`vite: command not found` during the Vercel build**: `vercel.json` installs
  dev dependencies with `npm ci --include=dev`; keep that build command.
