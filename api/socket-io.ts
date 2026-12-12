import http from 'http';
import { Server } from 'socket.io';
import { registerSocketHandlers } from '../server/socket';
import { attachRedisAdapter } from '../server/redisAdapter';
import { getRedisUrl, getRoomStore } from '../server/store';

const httpServer = http.createServer();
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

if (process.env.VERCEL && !getRedisUrl()) {
  throw new Error(
    'REDIS_URL is required on Vercel. Connect an Upstash Redis database from the Vercel Marketplace, then redeploy.'
  );
}

attachRedisAdapter(io);
registerSocketHandlers(io, getRoomStore());

export default httpServer;
