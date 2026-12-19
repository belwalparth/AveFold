// Only fixed event codes and a generated request ID enter logs. No questions,
// answers, IPs, provider payloads, environment values or arbitrary exception text.
const CODES = new Set(['configuration_missing', 'limiter_unavailable', 'provider_unavailable', 'provider_timeout', 'provider_invalid_response']);
export function securityEvent(code, requestId) {
  if (!CODES.has(code) || !/^[a-f0-9-]{36}$/.test(requestId)) return;
  console.error(JSON.stringify({ event: 'chat_failure', code, request_id: requestId }));
}
