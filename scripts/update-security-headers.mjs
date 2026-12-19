import { readFile, writeFile } from 'node:fs/promises';
import { securityHeaders } from '../lib/security-headers.mjs';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const configPath = new URL('vercel.json', root);
const config = JSON.parse(await readFile(configPath, 'utf8'));
const headers = Object.entries(securityHeaders(html)).map(([key, value]) => ({ key, value }));
const rule = config.headers.find(item => item.source === '/(.*)');
if (!rule) throw new Error('Missing global security-header rule.');
rule.headers = headers;
await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
console.log('Updated exact script/style CSP hashes and security headers.');
