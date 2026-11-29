import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';

export const SESSION_TOKEN = crypto.randomBytes(32).toString('hex');

const ALLOWED_HOSTS = new Set([
  'localhost:5288',
  '127.0.0.1:5288',
  '[::1]:5288',
  'localhost',
  '127.0.0.1',
  '[::1]'
]);

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5288',
  'http://127.0.0.1:5288',
  'http://[::1]:5288'
]);

export const ALLOWED_LOCAL_AI_PORTS = new Set([11434, 1234, 8000, 8080, 3000]);

export const APP_CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' blob: data: ws://localhost:5288 ws://127.0.0.1:5288 https://api.open-meteo.com https://fonts.googleapis.com https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "frame-src 'none'"
].join('; ');

export const SVG_SANDBOX_CSP = "sandbox; default-src 'none'; style-src 'unsafe-inline'";

export function sendJsonError(res, statusCode, message, extra = null) {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ ok: false, error: message, ...(extra || {}) }));
}

export function isAllowedHost(req) {
  const host = String(req?.headers?.host || '').trim().toLowerCase();
  return ALLOWED_HOSTS.has(host);
}

export function verifySessionToken(req) {
  const provided = String(req?.headers?.['x-dk-session-token'] || '').trim();
  if (!provided || provided.length !== SESSION_TOKEN.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(SESSION_TOKEN, 'utf8'));
  } catch {
    return false;
  }
}

export function applySecurityHeaders(req, res, { isSvgAsset = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', isSvgAsset ? SVG_SANDBOX_CSP : APP_CSP_HEADER);
}

export function guardRequest(
  req,
  res,
  { requireToken = true, requireJson = false, allowedMethods = null } = {}
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (Array.isArray(allowedMethods) && !allowedMethods.includes(req.method)) {
    sendJsonError(res, 405, 'Method not allowed.');
    return false;
  }

  if (!isAllowedHost(req)) {
    sendJsonError(res, 403, 'Forbidden host.');
    return false;
  }

  const fetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    sendJsonError(res, 403, 'Cross-site request blocked.');
    return false;
  }

  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    sendJsonError(res, 403, 'Forbidden origin.');
    return false;
  }

  if (requireToken && !verifySessionToken(req)) {
    sendJsonError(res, 403, 'Missing or invalid studio session token.');
    return false;
  }

  if (requireJson) {
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) {
      sendJsonError(res, 415, 'Content-Type must be application/json.');
      return false;
    }
  }

  return true;
}

export function safeDecode(raw) {
  try {
    return decodeURIComponent(String(raw ?? ''));
  } catch {
    return null;
  }
}

function normalizePathForCompare(p) {
  return process.platform === 'win32' ? p.toLowerCase() : p;
}

export function resolveSafeChildPath(rootDir, ...segments) {
  if (!rootDir || segments.some((s) => typeof s !== 'string' || !s || s.includes('\0'))) {
    return null;
  }
  const root = path.resolve(rootDir);
  const target = path.resolve(root, ...segments);
  const rel = path.relative(normalizePathForCompare(root), normalizePathForCompare(target));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return null;
  }

  // Reject symlinks anywhere along the resolved chain inside root
  const parts = path.relative(root, target).split(path.sep).filter(Boolean);
  let cursor = root;
  try {
    if (fs.existsSync(root) && fs.lstatSync(root).isSymbolicLink()) return null;
    for (const part of parts) {
      cursor = path.join(cursor, part);
      if (!fs.existsSync(cursor)) break;
      if (fs.lstatSync(cursor).isSymbolicLink()) return null;
    }
  } catch {
    return null;
  }

  return target;
}

export function verifyFileMagicBytes(filePathOrBuf, expectedExt) {
  const ext = String(expectedExt || '').toLowerCase();
  let buf;
  if (Buffer.isBuffer(filePathOrBuf)) {
    buf = filePathOrBuf.subarray(0, 16);
  } else {
    let fd;
    try {
      fd = fs.openSync(filePathOrBuf, 'r');
      buf = Buffer.alloc(16);
      const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
      buf = buf.subarray(0, bytesRead);
    } catch {
      return false;
    } finally {
      if (fd !== undefined) {
        try {
          fs.closeSync(fd);
        } catch {}
      }
    }
  }

  if (buf.length < 4) return false;

  if (ext === '.png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }

  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    );
  }

  if (ext === '.pdf') {
    return buf.length >= 5 && buf.toString('ascii', 0, 5) === '%PDF-';
  }

  if (ext === '.docx' || ext === '.pptx') {
    return (
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      ((buf[2] === 0x03 && buf[3] === 0x04) ||
        (buf[2] === 0x05 && buf[3] === 0x06) ||
        (buf[2] === 0x07 && buf[3] === 0x08))
    );
  }

  if (ext === '.doc' || ext === '.ppt') {
    return (
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0 &&
      buf[4] === 0xa1 &&
      buf[5] === 0xb1 &&
      buf[6] === 0x1a &&
      buf[7] === 0xe1
    );
  }

  return false;
}

function isBlockedIpv4(ip) {
  const parts = ip.split('.').map((x) => Number(x));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIp(rawIp) {
  const ip = String(rawIp || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;
  if (ip.includes('.')) {
    if (ip.startsWith('::ffff:')) {
      return isBlockedIpv4(ip.slice(7));
    }
    return isBlockedIpv4(ip);
  }
  const bare = ip.split('%')[0];
  if (bare === '::' || bare === '::1') return true;
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(bare)) return true; // IPv6 ULA fc00::/7
  if (/^fe[89ab][0-9a-f]:/i.test(bare)) return true; // IPv6 link-local fe80::/10
  if (/^ff[0-9a-f]{2}:/i.test(bare)) return true; // IPv6 multicast
  return false;
}

export async function validateOutboundAiUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: false, error: 'Custom provider requires a Base URL.' };

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid Base URL format.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials inside Base URL are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const isLoopbackName = host === 'localhost' || host === '127.0.0.1' || host === '::1';

  if (isLoopbackName) {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// or https:// is allowed for local AI endpoints.' };
    }
    const effectivePort = Number(parsed.port) || (parsed.protocol === 'https:' ? 443 : 80);
    if (!ALLOWED_LOCAL_AI_PORTS.has(effectivePort)) {
      return {
        ok: false,
        error: `Local port ${effectivePort} is blocked. Use Ollama (11434), LM Studio (1234), or standard AI ports (3000, 8000, 8080).`
      };
    }
    return { ok: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Remote Custom Base URL must use HTTPS.' };
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
    if (isBlockedIp(host)) {
      return { ok: false, error: 'Private or internal IP addresses are blocked.' };
    }
    return { ok: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
  }

  try {
    const records = await dns.promises.lookup(host, { all: true, verbatim: true });
    if (!Array.isArray(records) || records.length === 0) {
      return { ok: false, error: 'Cannot resolve Base URL hostname.' };
    }
    if (records.some((r) => isBlockedIp(r.address))) {
      return { ok: false, error: 'Resolved host IP falls inside a blocked private/internal network.' };
    }
  } catch {
    return { ok: false, error: 'DNS lookup failed for Custom Base URL.' };
  }

  return { ok: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
}

export function createRateLimiter({ maxPerMinute = 40 } = {}) {
  const hits = [];
  return function allowRequest() {
    const now = Date.now();
    const cutoff = now - 60000;
    while (hits.length > 0 && hits[0] < cutoff) {
      hits.shift();
    }
    if (hits.length >= maxPerMinute) return false;
    hits.push(now);
    return true;
  };
}

let conversionBusy = false;

export function acquireConversionSlot() {
  if (conversionBusy) return false;
  conversionBusy = true;
  return true;
}

export function releaseConversionSlot() {
  conversionBusy = false;
}
