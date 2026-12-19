import assert from 'node:assert/strict';
import { reserveUsage } from '../lib/limits.mjs';

// Explicit integration check: uses temporary, expiring Redis counter namespaces.
// It makes no OpenAI calls and never logs credentials or real visitor IPs.
const prefix = `avefold:verification:${Date.now()}`;
const env = { ...process.env, RATE_LIMIT_PREFIX: `${prefix}:minute`, CHAT_DAILY_LIMIT: '100' };
const minute = await Promise.all(Array.from({ length: 7 }, () => reserveUsage('synthetic-client', { env })));
assert.equal(minute.filter(result => result.allowed).length, 6);
const dailyEnv = { ...env, RATE_LIMIT_PREFIX: `${prefix}:daily`, CHAT_DAILY_LIMIT: '2' };
const daily = await Promise.all(['one', 'two', 'three'].map(ip => reserveUsage(ip, { env: dailyEnv })));
assert.equal(daily.filter(result => result.allowed).length, 2);
console.log(JSON.stringify({ sharedRedis: 'passed', concurrentMinuteLimit: '6/7 accepted', sharedDailyLimit: '2/3 accepted', openaiRequests: 0 }));
