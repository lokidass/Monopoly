import { getRedisUrl, getRoomStore, listPublicRooms } from '../server/store';

export default async function handler(_req: unknown, res: any): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (process.env.VERCEL && !getRedisUrl()) {
    res.status(500).json({ error: 'REDIS_URL is not configured.' });
    return;
  }

  try {
    res.status(200).json(await listPublicRooms(getRoomStore()));
  } catch (err) {
    console.error('[api] failed to list rooms', err);
    res.status(500).json({ error: 'Room store unavailable.' });
  }
}
