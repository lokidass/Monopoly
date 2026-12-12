import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { getRedisUrl } from './store';

export function attachRedisAdapter(io: Server): void {
  const url = getRedisUrl();
  if (!url) return;

  const pubClient = new Redis(url, { maxRetriesPerRequest: 5 });
  const subClient = pubClient.duplicate();

  pubClient.on('error', (err) => console.error('[redis adapter pub]', err.message));
  subClient.on('error', (err) => console.error('[redis adapter sub]', err.message));

  io.adapter(createAdapter(pubClient, subClient));
}
