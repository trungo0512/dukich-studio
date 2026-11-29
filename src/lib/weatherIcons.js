/**
 * Dual Light/Dark Frosted-Glass Weather Icons
 * - Light mode set follows Reference Image 2 (pure white frosted cloud, golden-orange orb glow, sky-blue pills)
 * - Night/Dark mode set follows Reference Image 3 (smoky translucent cloud, luminous gold orb/moon, cobalt rain & bolt)
 */

const CLOUD_PATH =
  'M13.5 31.8h20.2a6.1 6.1 0 0 0 .9-12.1 8.3 8.3 0 0 0-16-1.9 6.3 6.3 0 0 0-5.1 14Z';

function renderLightWeatherSvg(sceneKind) {
  const uid = `wxl-${sceneKind}`;

  if (sceneKind === 'sunny') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <radialGradient id="${uid}-sun" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FFE14D"/>
            <stop offset="55%" stop-color="#FFA818"/>
            <stop offset="100%" stop-color="#F95716"/>
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="13.5" fill="url(#${uid}-sun)"/>
      </svg>
    `;
  }

  if (sceneKind === 'partly-cloudy') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-sun" x1="22" y1="8" x2="38" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE042"/>
            <stop offset="100%" stop-color="#F9631B"/>
          </linearGradient>
          <filter id="${uid}-glow" x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.2"/>
          </filter>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <circle cx="31.5" cy="17.5" r="8.2" fill="url(#${uid}-sun)"/>
        <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.93" filter="url(#${uid}-sh)"/>
        <circle cx="29" cy="20" r="5.4" fill="#FB923C" fill-opacity="0.34" filter="url(#${uid}-glow)"/>
      </svg>
    `;
  }

  if (sceneKind === 'slight-rain') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <filter id="${uid}-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2"/>
          </filter>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.95" filter="url(#${uid}-sh)"/>
        <ellipse cx="24" cy="29.5" rx="9" ry="2.2" fill="#38BDF8" fill-opacity="0.28" filter="url(#${uid}-blur)"/>
        <g stroke="#38A7F5" stroke-width="2.5" stroke-linecap="round">
          <line x1="17.5" y1="34.5" x2="17.5" y2="37.2"/>
          <line x1="23.5" y1="33.8" x2="23.5" y2="38.2"/>
          <line x1="29.5" y1="34.5" x2="29.5" y2="37.2"/>
          <line x1="20.5" y1="39.5" x2="20.5" y2="41.8"/>
          <line x1="26.5" y1="39.5" x2="26.5" y2="41.8"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'heavy-rain') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <filter id="${uid}-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.3"/>
          </filter>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.95" filter="url(#${uid}-sh)"/>
        <ellipse cx="24" cy="29.5" rx="10" ry="2.4" fill="#38BDF8" fill-opacity="0.34" filter="url(#${uid}-blur)"/>
        <g stroke="#2B9DF4" stroke-width="2.6" stroke-linecap="round">
          <line x1="16.8" y1="34.2" x2="19.2" y2="39.5"/>
          <line x1="22.8" y1="34" x2="25.6" y2="41"/>
          <line x1="28.8" y1="34.2" x2="31.2" y2="39.5"/>
          <line x1="20.4" y1="41.6" x2="21.4" y2="43.4"/>
          <line x1="27.2" y1="41.6" x2="28.2" y2="43.4"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'storm') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-bolt" x1="20" y1="28" x2="28" y2="43" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFD426"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.95" filter="url(#${uid}-sh)"/>
        <path d="M22.2 29.8h5.4l-2.3 4.8h3.4l-5.6 8.2 1.2-5.8h-3.1l1-7.2Z" fill="url(#${uid}-bolt)"/>
        <g stroke="#38A7F5" stroke-width="2.4" stroke-linecap="round">
          <line x1="16.2" y1="34.5" x2="17.8" y2="38.2"/>
          <line x1="30.8" y1="34.5" x2="32.4" y2="38.2"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'fog') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-sun" x1="16" y1="10" x2="32" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE042"/>
            <stop offset="100%" stop-color="#F9631B"/>
          </linearGradient>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <circle cx="24" cy="21" r="9.5" fill="url(#${uid}-sun)"/>
        <g stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" filter="url(#${uid}-sh)">
          <line x1="12" y1="27.5" x2="29" y2="27.5"/>
          <line x1="18" y1="33" x2="36" y2="33"/>
          <line x1="14" y1="38.5" x2="26" y2="38.5"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'clear-night') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-moon" x1="14" y1="10" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE14D"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
        </defs>
        <path d="M27.6 10.8a12.8 12.8 0 1 0 11.4 18.6 10.4 10.4 0 0 1-11.4-18.6Z" fill="url(#${uid}-moon)"/>
      </svg>
    `;
  }

  if (sceneKind === 'partly-cloudy-night') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-moon" x1="26" y1="8" x2="40" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE14D"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
          <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
          </filter>
        </defs>
        <path d="M30.5 9.2a8.2 8.2 0 1 0 7.4 11.8 6.6 6.6 0 0 1-7.4-11.8Z" fill="url(#${uid}-moon)"/>
        <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.93" filter="url(#${uid}-sh)"/>
      </svg>
    `;
  }

  // Overcast (frosted layered white cloud)
  return `
    <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
      <defs>
        <filter id="${uid}-sh" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.1"/>
        </filter>
      </defs>
      <path d="M18 27h16.5a5 5 0 0 0 .7-9.9 6.8 6.8 0 0 0-13.1-1.5A5.2 5.2 0 0 0 18 27Z" fill="#E2E8F0" fill-opacity="0.85"/>
      <path d="${CLOUD_PATH}" fill="#FFFFFF" fill-opacity="0.95" filter="url(#${uid}-sh)"/>
    </svg>
  `;
}

function renderDarkWeatherSvg(sceneKind) {
  const uid = `wxd-${sceneKind}`;

  if (sceneKind === 'sunny') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <radialGradient id="${uid}-sun" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#FFE652"/>
            <stop offset="60%" stop-color="#FFA919"/>
            <stop offset="100%" stop-color="#F96B16"/>
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="10.2" fill="url(#${uid}-sun)"/>
        <g fill="#FBBF24">
          <circle cx="24" cy="8.5" r="1.4"/>
          <circle cx="24" cy="39.5" r="1.4"/>
          <circle cx="8.5" cy="24" r="1.4"/>
          <circle cx="39.5" cy="24" r="1.4"/>
          <circle cx="13" cy="13" r="1.3"/>
          <circle cx="35" cy="13" r="1.3"/>
          <circle cx="13" cy="35" r="1.3"/>
          <circle cx="35" cy="35" r="1.3"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'partly-cloudy') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-sun" x1="25" y1="10" x2="39" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE652"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
          <linearGradient id="${uid}-cl" x1="10" y1="12" x2="36" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#9CA397" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#6B7268" stop-opacity="0.88"/>
          </linearGradient>
        </defs>
        <circle cx="32.5" cy="17.5" r="6.8" fill="url(#${uid}-sun)"/>
        <g fill="#FBBF24">
          <circle cx="32.5" cy="7.8" r="1.1"/>
          <circle cx="40.5" cy="11.5" r="1.1"/>
          <circle cx="42" cy="19.5" r="1.1"/>
          <circle cx="24.5" cy="11.5" r="1.1"/>
        </g>
        <path d="${CLOUD_PATH}" fill="url(#${uid}-cl)" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
      </svg>
    `;
  }

  if (sceneKind === 'slight-rain') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-cl" x1="10" y1="12" x2="36" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#9CA397" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#6B7268" stop-opacity="0.88"/>
          </linearGradient>
          <filter id="${uid}-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2"/>
          </filter>
        </defs>
        <ellipse cx="24" cy="30" rx="9" ry="2.2" fill="#3B82F6" fill-opacity="0.45" filter="url(#${uid}-blur)"/>
        <path d="${CLOUD_PATH}" fill="url(#${uid}-cl)" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
        <g stroke="#3B82F6" stroke-width="2.5" stroke-linecap="round">
          <line x1="19" y1="34.5" x2="17.4" y2="39"/>
          <line x1="25" y1="34.5" x2="23.4" y2="39"/>
          <line x1="31" y1="34.5" x2="29.4" y2="39"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'heavy-rain') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-cl" x1="10" y1="12" x2="36" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#9CA397" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#6B7268" stop-opacity="0.88"/>
          </linearGradient>
          <filter id="${uid}-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4"/>
          </filter>
        </defs>
        <ellipse cx="24" cy="30" rx="10.5" ry="2.5" fill="#2563EB" fill-opacity="0.55" filter="url(#${uid}-blur)"/>
        <path d="${CLOUD_PATH}" fill="url(#${uid}-cl)" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
        <g stroke="#3B82F6" stroke-width="2.4" stroke-linecap="round">
          <line x1="17.2" y1="34.2" x2="15.5" y2="38.8"/>
          <line x1="22.8" y1="34.2" x2="21.1" y2="38.8"/>
          <line x1="28.4" y1="34.2" x2="26.7" y2="38.8"/>
          <line x1="33.4" y1="34.2" x2="31.7" y2="38.8"/>
          <line x1="19.4" y1="40.6" x2="18.6" y2="42.4"/>
          <line x1="25" y1="40.6" x2="24.2" y2="42.4"/>
          <line x1="30.6" y1="40.6" x2="29.8" y2="42.4"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'storm') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-cl" x1="10" y1="12" x2="36" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#9CA397" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#6B7268" stop-opacity="0.88"/>
          </linearGradient>
        </defs>
        <path d="${CLOUD_PATH}" fill="url(#${uid}-cl)" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
        <path d="M23.5 30.2h5.2l-2.6 4.4h3.2l-6 8 1.4-5.4h-2.8l1.6-7Z" fill="#3B82F6"/>
        <g stroke="#60A5FA" stroke-width="2.2" stroke-linecap="round">
          <line x1="17" y1="34.5" x2="15.5" y2="38.2"/>
          <line x1="33" y1="34.5" x2="31.5" y2="38.2"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'fog') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <radialGradient id="${uid}-sun" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#FFE652"/>
            <stop offset="100%" stop-color="#F96B16"/>
          </radialGradient>
        </defs>
        <circle cx="24" cy="21" r="8.6" fill="url(#${uid}-sun)"/>
        <g fill="#FBBF24">
          <circle cx="24" cy="8" r="1.2"/>
          <circle cx="13" cy="13" r="1.1"/>
          <circle cx="35" cy="13" r="1.1"/>
          <circle cx="11" cy="22" r="1.1"/>
          <circle cx="37" cy="22" r="1.1"/>
        </g>
        <g stroke="rgba(226, 232, 240, 0.85)" stroke-width="3" stroke-linecap="round">
          <line x1="12" y1="28.5" x2="27" y2="28.5"/>
          <line x1="19" y1="34" x2="36" y2="34"/>
          <line x1="14" y1="39.5" x2="28" y2="39.5"/>
        </g>
      </svg>
    `;
  }

  if (sceneKind === 'clear-night') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-moon" x1="14" y1="10" x2="35" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE652"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
        </defs>
        <path d="M27.6 10.8a12.8 12.8 0 1 0 11.4 18.6 10.4 10.4 0 0 1-11.4-18.6Z" fill="url(#${uid}-moon)"/>
      </svg>
    `;
  }

  if (sceneKind === 'partly-cloudy-night') {
    return `
      <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
        <defs>
          <linearGradient id="${uid}-moon" x1="25" y1="9" x2="39" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE652"/>
            <stop offset="100%" stop-color="#F97316"/>
          </linearGradient>
          <linearGradient id="${uid}-cl" x1="10" y1="12" x2="36" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#9CA397" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#6B7268" stop-opacity="0.88"/>
          </linearGradient>
        </defs>
        <path d="M30.6 9.5a8.2 8.2 0 1 0 7.2 11.6 6.4 6.4 0 0 1-7.2-11.6Z" fill="url(#${uid}-moon)"/>
        <path d="${CLOUD_PATH}" fill="url(#${uid}-cl)" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
      </svg>
    `;
  }

  // Overcast Night Mode (warm-cream luminous frosted double cloud from Ref 3)
  return `
    <svg viewBox="0 0 48 48" class="dw-wx-svg" fill="none">
      <defs>
        <linearGradient id="${uid}-warm" x1="14" y1="11" x2="34" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FEFCE8" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#A3A89A" stop-opacity="0.82"/>
        </linearGradient>
      </defs>
      <path d="M18.5 27.5h17.2a5.2 5.2 0 0 0 .8-10.3 7.1 7.1 0 0 0-13.6-1.6 5.4 5.4 0 0 0-4.4 11.9Z" fill="rgba(163, 168, 154, 0.55)" stroke="rgba(255,255,255,0.24)" stroke-width="0.8"/>
      <path d="${CLOUD_PATH}" fill="url(#${uid}-warm)" stroke="rgba(255,255,255,0.34)" stroke-width="0.9"/>
    </svg>
  `;
}

export function renderAdaptiveWeatherIcon(sceneKind = 'partly-cloudy') {
  return `<span class="dw-wx-icon-dual" aria-hidden="true"><span class="dw-wx-ico-light">${renderLightWeatherSvg(sceneKind)}</span><span class="dw-wx-ico-dark">${renderDarkWeatherSvg(sceneKind)}</span></span>`;
}
