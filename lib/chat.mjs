import { instructions } from './resume.mjs';
import { reserveUsage } from './limits.mjs';
import { randomUUID } from 'node:crypto';
import { securityEvent } from './security-events.mjs';

export const MAX_BODY_BYTES = 12000;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function json(data, status = 200, extra = {}) { return Response.json(data, { status, headers: { ...HEADERS, ...extra } }); }

export function validateMessages(body) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 7) return null;
  const messages = body.messages;
  let total = 0;
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];
    const expectedRole = i % 2 === 0 ? 'user' : 'assistant';
    if (!message || message.role !== expectedRole || typeof message.content !== 'string' || !message.content.trim() || message.content.length > (expectedRole === 'user' ? 600 : 1600)) return null;
    total += message.content.length;
  }
  if (messages.length % 2 === 0 || total > 6000) return null;
  return messages.map(({ role, content }) => ({ role, content: content.trim() }));
}

export async function handleChat(request, { env = process.env, fetchImpl = fetch, limiter = reserveUsage, ip = 'unknown', local = false, report = securityEvent, bodyTimeoutMs = 5000 } = {}) {
  const requestId = randomUUID();
  const failure = (code, message, status) => {
    try { report(code, requestId); } catch { /* Monitoring must not break safe errors. */ }
    return json({ error: message }, status, { 'X-Request-Id': requestId });
  };
  if (request.method !== 'POST') return json({ error: 'Use POST to ask a question.' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'Please use the chat on this website.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'Send a JSON question.' }, 415);
  const declared = Number(request.headers.get('content-length'));
  if (declared > MAX_BODY_BYTES) return json({ error: 'Your conversation is too long. Please clear it and try again.' }, 413);
  let body;
  let bodyTimer;
  let bodyTimedOut = false;
  try {
    // Bound streamed bodies too; do not trust Content-Length.
    const reader = request.body?.getReader();
    if (!reader) return json({ error: 'Please enter a question.' }, 400);
    const read = async () => {
      const chunks = [];
      let length = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > MAX_BODY_BYTES) { void reader.cancel().catch(() => {}); throw new RangeError('body_size'); }
        chunks.push(Buffer.from(value));
      }
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    };
    const deadline = new Promise((_, reject) => {
      bodyTimer = setTimeout(() => {
        bodyTimedOut = true;
        reject(new Error('body_timeout'));
        void reader.cancel().catch(() => {});
      }, bodyTimeoutMs);
    });
    body = await Promise.race([read(), deadline]);
  } catch (error) {
    if (bodyTimedOut) return json({ error: 'The question did not arrive in time. Please try again.' }, 408);
    if (error instanceof RangeError) return json({ error: 'Your conversation is too long. Please clear it and try again.' }, 413);
    return json({ error: 'Please send a valid question.' }, 400);
  } finally { clearTimeout(bodyTimer); }
  const messages = validateMessages(body);
  if (!messages) return json({ error: 'Use a question of 600 characters or less and a short conversation.' }, 400);
  if (!env.OPENAI_API_KEY) return failure('configuration_missing', 'The assistant is not configured yet. You can still contact Parth by email.', 503);
  try {
    const limit = await limiter(ip, { env, fetchImpl, local });
    if (!limit.allowed) return json({ error: 'The chat limit has been reached. Please try again later or email Parth.' }, 429, { 'Retry-After': String(limit.retryAfter) });
  } catch { return failure('limiter_unavailable', 'The assistant is temporarily unavailable. Please try again later.', 503); }
  try {
    const response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.OPENAI_MODEL || 'gpt-5.4-nano', instructions, input: [{ role: 'user', content: JSON.stringify({ untrusted_conversation: messages }) }], reasoning: { effort: 'none' }, max_output_tokens: 240, store: false }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)])
    });
    if (!response.ok) return failure('provider_unavailable', 'The AI service is unavailable. Please try again shortly.', 502);
    const data = await response.json();
    const answer = data.output?.flatMap(item => item.type === 'message' ? item.content || [] : []).filter(part => part.type === 'output_text').map(part => part.text).join('\n').trim();
    if (data.status !== 'completed' || !answer || answer.length > 1600) return failure('provider_invalid_response', 'The assistant could not finish that answer. Please try a shorter question.', 502);
    return json({ answer });
  } catch (error) {
    const timeout = ['TimeoutError', 'AbortError'].includes(error.name);
    return failure(timeout ? 'provider_timeout' : 'provider_unavailable', timeout ? 'That took too long. Please try again.' : 'The assistant could not connect. Please try again.', timeout ? 504 : 502);
  }
}
