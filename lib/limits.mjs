import { createHash } from 'node:crypto';

// Both limits are reserved atomically before spending provider tokens. No refunds
// on provider errors: repeated failures must not bypass the ceiling.
export const RESERVE_SCRIPT = `
local minute = tonumber(redis.call('GET', KEYS[1]) or '0')
local daily = tonumber(redis.call('GET', KEYS[2]) or '0')
if minute >= tonumber(ARGV[1]) then return 1 end
if daily >= tonumber(ARGV[2]) then return 2 end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], 120)
redis.call('INCR', KEYS[2])
redis.call('EXPIRE', KEYS[2], 172800)
return 0`;

const localCounters = new Map();

export async function reserveUsage(ip, { env = process.env, fetchImpl = fetch, now = Date.now(), local = false } = {}) {
  const dailyLimit = Number(env.CHAT_DAILY_LIMIT || 100);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 10000) throw new Error('limits_config');
  const prefix = env.RATE_LIMIT_PREFIX || 'avefold';
  const identity = createHash('sha256').update(ip).digest('hex').slice(0, 32);
  const keys = [`${prefix}:minute:${Math.floor(now / 60000)}:${identity}`, `${prefix}:day:${Math.floor(now / 86400000)}`];
  // Vercel Marketplace uses KV_* names; direct Upstash setups use UPSTASH_*.
  const direct = env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN;
  const redisUrl = direct ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL;
  const redisToken = direct ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN;
  if (redisUrl && redisToken) {
    const url = new URL(redisUrl);
    if (url.protocol !== 'https:') throw new Error('limits_config');
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', RESERVE_SCRIPT, '2', ...keys, '6', String(dailyLimit)]),
      signal: AbortSignal.timeout(3000)
    });
    if (!response.ok) throw new Error('limits_unavailable');
    const data = await response.json();
    if (![0, 1, 2].includes(data.result) || data.error) throw new Error('limits_unavailable');
    return { allowed: data.result === 0, retryAfter: data.result === 2 ? Math.ceil((86400000 - now % 86400000) / 1000) : 60 };
  }
  // Only the loopback development adapter may opt into this path.
  if (!local || env.VERCEL || env.NODE_ENV === 'production') throw new Error('limits_missing');
  for (const [key, value] of localCounters) if (value.expires <= now) localCounters.delete(key);
  const counts = keys.map(key => localCounters.get(key)?.count || 0);
  if (counts[0] >= 6 || counts[1] >= dailyLimit) return { allowed: false, retryAfter: counts[1] >= dailyLimit ? Math.ceil((86400000 - now % 86400000) / 1000) : 60 };
  keys.forEach((key, i) => localCounters.set(key, { count: counts[i] + 1, expires: now + (i ? 172800000 : 120000) }));
  return { allowed: true };
}
