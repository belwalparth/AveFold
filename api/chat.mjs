import { handleChat } from '../lib/chat.mjs';

// Vercel's Node.js Web handler. The platform supplies the trusted client IP.
export default {
  fetch(request) {
    return handleChat(request, { ip: request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown' });
  }
};
