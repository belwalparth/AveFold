import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { normalizeHtml, securityHeaders } from '../lib/security-headers.mjs';

// Publish only the frontend and original resume, never source or local secrets.
const output = new URL('../public/', import.meta.url);
const html = normalizeHtml(await readFile(new URL('../index.html', import.meta.url), 'utf8'));
const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const configured = Object.fromEntries(config.headers.find(rule => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]));
for (const [key, value] of Object.entries(securityHeaders(html))) {
  if (configured[key] !== value) throw new Error(`Stale ${key}. Run npm run security:headers before building or deploying.`);
}
await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), html);
await copyFile(new URL('../Parth_Belwal_AI_Engineer.pdf', import.meta.url), new URL('resume.pdf', output));
console.log('Static output prepared in public/.');
