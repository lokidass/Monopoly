# Monopoly

Browser-based strategy Monopoly with military, diplomacy, and contracts.

## Local development

```bash
npm install
npm run dev
```

The UI runs on `http://localhost:5173` and proxies `/socket.io` and `/api` to the game server on `http://localhost:3001`.

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for full instructions.

> **Vercel full stack:** the UI and the Socket.IO server can both run on Vercel. Connect an Upstash Redis database from the Vercel Marketplace so every function instance shares room state. See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the one-time Redis setup and Vercel notes.
