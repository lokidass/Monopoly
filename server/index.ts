import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { getRoomStore, listPublicRooms } from './store';
import { attachRedisAdapter } from './redisAdapter';
import { registerSocketHandlers } from './socket';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const store = getRoomStore();

attachRedisAdapter(io);
registerSocketHandlers(io, store);

app.use(express.json());

app.get('/api/rooms', async (_req, res) => {
  try {
    res.json(await listPublicRooms(store));
  } catch (err) {
    console.error('[api] failed to list rooms', err);
    res.status(500).json({ error: 'Room store unavailable.' });
  }
});

const distPath = path.resolve(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`Dominion Strategy Server listening on http://localhost:${PORT}`);
});
