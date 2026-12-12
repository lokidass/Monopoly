import { Redis } from 'ioredis';
import { PublicRoomSummary } from '../shared/types';
import { ServerRoom } from './engine';

const ROOM_PREFIX = 'dominion:room:';
const ROOM_INDEX = 'dominion:rooms';
const LOCK_PREFIX = 'dominion:lock:';
const ROOM_TTL_SECONDS = 60 * 60 * 24;
const LOCK_TTL_MS = 10_000;

export class RoomBusyError extends Error {
  constructor() {
    super('Room is busy. Try again.');
    this.name = 'RoomBusyError';
  }
}

export interface RoomStore {
  get(code: string): Promise<ServerRoom | null>;
  create(code: string, room: ServerRoom): Promise<boolean>;
  save(room: ServerRoom): Promise<void>;
  remove(code: string): Promise<void>;
  list(): Promise<ServerRoom[]>;
  withLock<T>(code: string, fn: () => Promise<T>): Promise<T>;
}

function serialize(room: ServerRoom): string {
  return JSON.stringify(room);
}

function deserialize(raw: string): ServerRoom | null {
  try {
    const parsed = JSON.parse(raw) as ServerRoom;
    if (!parsed?.state?.roomCode) return null;
    return parsed;
  } catch {
    return null;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertExec(results: Array<[Error | null, unknown]> | null): void {
  if (!results) throw new Error('Redis transaction was aborted.');
  for (const [err] of results) {
    if (err) throw err;
  }
}

class MemoryRoomStore implements RoomStore {
  private rooms = new Map<string, string>();
  private queues = new Map<string, Promise<void>>();

  async get(code: string): Promise<ServerRoom | null> {
    const raw = this.rooms.get(code);
    return raw ? deserialize(raw) : null;
  }

  async create(code: string, room: ServerRoom): Promise<boolean> {
    if (this.rooms.has(code)) return false;
    this.rooms.set(code, serialize(room));
    return true;
  }

  async save(room: ServerRoom): Promise<void> {
    this.rooms.set(room.state.roomCode, serialize(room));
  }

  async remove(code: string): Promise<void> {
    this.rooms.delete(code);
  }

  async list(): Promise<ServerRoom[]> {
    const rooms: ServerRoom[] = [];
    for (const raw of this.rooms.values()) {
      const room = deserialize(raw);
      if (room) rooms.push(room);
    }
    return rooms;
  }

  async withLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(code) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.queues.set(code, tail);

    await previous.catch(() => {});
    try {
      return await fn();
    } finally {
      release();
      if (this.queues.get(code) === tail) {
        this.queues.delete(code);
      }
    }
  }
}

class RedisRoomStore implements RoomStore {
  constructor(private redis: Redis) {}

  async get(code: string): Promise<ServerRoom | null> {
    const raw = await this.redis.get(ROOM_PREFIX + code);
    return raw ? deserialize(raw) : null;
  }

  async create(code: string, room: ServerRoom): Promise<boolean> {
    const result = await this.redis.set(ROOM_PREFIX + code, serialize(room), 'EX', ROOM_TTL_SECONDS, 'NX');
    if (result !== 'OK') return false;
    await this.redis.sadd(ROOM_INDEX, code);
    return true;
  }

  async save(room: ServerRoom): Promise<void> {
    const code = room.state.roomCode;
    const results = await this.redis
      .multi()
      .set(ROOM_PREFIX + code, serialize(room), 'EX', ROOM_TTL_SECONDS)
      .sadd(ROOM_INDEX, code)
      .exec();
    assertExec(results);
  }

  async remove(code: string): Promise<void> {
    const results = await this.redis.multi().del(ROOM_PREFIX + code).srem(ROOM_INDEX, code).exec();
    assertExec(results);
  }

  async list(): Promise<ServerRoom[]> {
    const codes = await this.redis.smembers(ROOM_INDEX);
    if (codes.length === 0) return [];

    const raws = await this.redis.mget(codes.map((code) => ROOM_PREFIX + code));
    const rooms: ServerRoom[] = [];
    const stale: string[] = [];

    raws.forEach((raw, index) => {
      if (!raw) {
        stale.push(codes[index]);
        return;
      }
      const room = deserialize(raw);
      if (room) rooms.push(room);
      else stale.push(codes[index]);
    });

    if (stale.length > 0) {
      await this.redis.srem(ROOM_INDEX, ...stale);
    }
    return rooms;
  }

  async withLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
    const key = LOCK_PREFIX + code;
    const token = `${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const deadline = Date.now() + 4_000;
    let acquired = false;

    while (Date.now() < deadline) {
      const result = await this.redis.set(key, token, 'PX', LOCK_TTL_MS, 'NX');
      if (result === 'OK') {
        acquired = true;
        break;
      }
      await delay(40 + Math.floor(Math.random() * 80));
    }

    if (!acquired) throw new RoomBusyError();

    try {
      return await fn();
    } finally {
      try {
        await this.redis.eval(
          'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end',
          1,
          key,
          token
        );
      } catch (err) {
        console.error('[redis] failed to release room lock', err);
      }
    }
  }
}

export function getRedisUrl(): string | undefined {
  const raw = process.env.REDIS_URL || process.env.KV_URL || process.env.UPSTASH_REDIS_URL;
  if (!raw) return undefined;

  // Upstash requires TLS. Some integrations expose KV_URL as redis:// even
  // though the endpoint only accepts TLS, so normalize Upstash URLs.
  if (/^redis:\/\//i.test(raw) && /\.upstash\.io(?::|\/|$)/i.test(raw)) {
    return raw.replace(/^redis:/i, 'rediss:');
  }
  return raw;
}

let redisClient: Redis | null = null;
let roomStore: RoomStore | null = null;

export function getRedisClient(): Redis | null {
  const url = getRedisUrl();
  if (!url) return null;

  if (!redisClient) {
    redisClient = new Redis(url, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });
    redisClient.on('error', (err) => {
      console.error('[redis]', err.message);
    });
  }
  return redisClient;
}

export function getRoomStore(): RoomStore {
  if (roomStore) return roomStore;

  const redis = getRedisClient();
  if (redis) {
    roomStore = new RedisRoomStore(redis);
  } else {
    console.warn('[store] REDIS_URL not set - using in-memory room state (single instance only).');
    roomStore = new MemoryRoomStore();
  }
  return roomStore;
}

export async function listPublicRooms(store: RoomStore): Promise<PublicRoomSummary[]> {
  const rooms = await store.list();
  const list: PublicRoomSummary[] = [];

  for (const room of rooms) {
    const { state } = room;
    if (!state.isPublic) continue;
    if (state.phase !== 'lobby' && state.players.every((p) => p.isBot || !p.connected)) continue;

    const host = state.players.find((p) => p.isHost) ?? state.players[0];
    list.push({
      roomCode: state.roomCode,
      hostName: host?.name ?? 'Commander',
      playerCount: state.players.length,
      maxPlayers: state.settings.maxPlayers,
      phase: state.phase,
      mapId: state.settings.mapId,
    });
  }

  return list;
}
