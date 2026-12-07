import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL;
const store = new Map();
const mockRedis = {
  status: "ready",
  get: async (k) => store.get(k) ?? null,
  set: async (k, v) => { store.set(k, v); return "OK"; },
  del: async (k) => { store.delete(k); return 1; },
  incr: async (k) => { const n = Number(store.get(k) || 0) + 1; store.set(k, n); return n; },
  eval: async (script, _numKeys, key, arg1, arg2, arg3) => {
    if (typeof script === "string" && script.includes("INCR")) {
      const current = Number(store.get(key) || 0) + 1;
      store.set(key, current);
      return [current, Number(arg1 || 60)];
    }
    if (typeof script === "string" && script.includes("GET")) {
      if (store.get(key) !== arg1) return 0;
      store.set(key, arg2);
      return 1;
    }
    return 0;
  },
  ping: async () => "PONG",
  once: () => {},
  removeListener: () => {},
};

const redisClient = redisUrl
  ? new Redis(redisUrl, {
      // Allow normal TLS/network setup time without letting Redis commands hang.
      connectTimeout: 5000,
      commandTimeout: 2000,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    })
  : null;

export const redis = redisClient || mockRedis;
