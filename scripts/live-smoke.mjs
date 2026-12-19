import assert from 'node:assert/strict';
import { handleChat } from '../lib/chat.mjs';

// One small paid request. Run explicitly; never part of npm test.
const request = new Request('http://localhost/api/chat', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: 'What did Parth study? One sentence.' }] })
});
const response = await handleChat(request, { local: true, ip: 'local-smoke' });
const data = await response.json();
assert.equal(response.status, 200, data.error);
assert.match(data.answer, /Electronics and Instrumentation/i);
assert.match(data.answer, /BITS Pilani/i);
console.log(JSON.stringify({ status: response.status, model: process.env.OPENAI_MODEL || 'gpt-5.4-nano', answer: data.answer }, null, 2));
