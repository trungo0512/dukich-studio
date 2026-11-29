// Same-origin session capability guard for Du Kich Studio local APIs.
// Extracts the per-process token from index.html once into closure memory, removes the DOM tag,
// and attaches X-DK-Session-Token strictly to same-origin /@api/ fetch calls.

const nativeFetch = typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : null;
let sessionToken = '';
let installed = false;

function captureSessionTokenFromDom() {
  if (typeof document === 'undefined') return '';
  const meta = document.querySelector('meta[name="dk-session-token"]');
  if (!meta) return sessionToken;
  const val = String(meta.getAttribute('content') || '').trim();
  meta.remove();
  if (val) sessionToken = val;
  return sessionToken;
}

captureSessionTokenFromDom();

function isSameOriginApiUrl(input) {
  if (typeof window === 'undefined') return false;
  const raw = typeof input === 'string' ? input : input?.url;
  if (!raw) return false;
  try {
    const resolved = new URL(raw, window.location.origin);
    return (
      resolved.origin === window.location.origin &&
      (resolved.pathname.startsWith('/@api/') ||
        resolved.pathname.startsWith('/@course-pdf/') ||
        resolved.pathname.startsWith('/@note-asset/'))
    );
  } catch {
    return false;
  }
}

export function installSameOriginApiGuard() {
  captureSessionTokenFromDom();
  if (installed || typeof window === 'undefined' || !nativeFetch) return;
  installed = true;

  window.fetch = function studioGuardedFetch(input, init = {}) {
    if (!isSameOriginApiUrl(input)) {
      return nativeFetch(input, init);
    }

    const token = captureSessionTokenFromDom();
    const baseHeaders = input instanceof Request ? input.headers : undefined;
    const headers = new Headers(baseHeaders);
    if (init && init.headers) {
      new Headers(init.headers).forEach((val, key) => headers.set(key, val));
    }
    if (token) {
      headers.set('X-DK-Session-Token', token);
    }

    return nativeFetch(input, {
      ...init,
      headers,
      credentials: 'same-origin'
    });
  };
}

export function dkFetch(input, init = {}) {
  installSameOriginApiGuard();
  return window.fetch(input, init);
}
