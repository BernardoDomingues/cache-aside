import Redis from 'ioredis';
import { config } from './config';

export const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2 });

export async function pingCache(): Promise<boolean> {
  return (await redis.ping()) === 'PONG';
}
