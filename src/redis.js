
import Redis from 'ioredis';
import { env } from './config/env.js';

/**
 * Create a Redis client for auth token storage and logout revocation.
 *
 * Key design:
 * refresh:token:{sha256}     → JSON metadata
 * refresh:family:{familyId}  → SET of token hashes
 * refresh:user:{userId}      → SET of token hashes
 * access:deny:{jti}          → "1"
 */
export function createRedis(url = env.redisUrl) {
  const client = new Redis(url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  client.on('error', (err) => {
    console.error('[redis]', err.message);
  });

  return client;
}

export async function pingRedis(client) {
  const pong = await client.ping();

  if (pong !== 'PONG') {
    throw new Error(`Unexpected Redis PING reply: ${pong}`);
  }

  return pong;
}

