import { mkdir, copyFile } from 'node:fs/promises';

// Publish only the frontend and original resume, never source or local secrets.
const output = new URL('../public/', import.meta.url);
await mkdir(output, { recursive: true });
await copyFile(new URL('../index.html', import.meta.url), new URL('index.html', output));
await copyFile(new URL('../Parth_Belwal_AI_Engineer.pdf', import.meta.url), new URL('resume.pdf', output));
console.log('Static output prepared in public/.');
