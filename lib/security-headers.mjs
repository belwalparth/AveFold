import { createHash } from 'node:crypto';

export const normalizeHtml = html => html.replace(/\r\n?/g, '\n');

export function securityHeaders(source, { production = true } = {}) {
  const html = normalizeHtml(source);
  const hashes = tag => [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi'))].map(match => {
    if (/\bsrc\s*=/i.test(match[1])) throw new Error('External scripts need a separate reviewed policy.');
    return `'sha256-${createHash('sha256').update(match[2], 'utf8').digest('base64')}'`;
  });
  const scripts = hashes('script');
  const styles = hashes('style');
  if (!scripts.length || !styles.length) throw new Error('Expected inline page scripts and styles.');
  const policy = [
    "default-src 'none'", `script-src ${scripts.join(' ')}`, "script-src-attr 'none'",
    `style-src ${styles.join(' ')}`, "style-src-attr 'none'", "img-src 'self' data:",
    "connect-src 'self'", "object-src 'none'", "frame-src 'none'", "worker-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    "require-trusted-types-for 'script'", "trusted-types 'none'",
    ...(production ? ['upgrade-insecure-requests'] : [])
  ].join('; ');
  return {
    'Content-Security-Policy': policy,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  };
}
