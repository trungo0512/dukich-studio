/**
 * Section A: Fixed 3-Card Adaptive Light/Dark Widgets (Du Kich Studio)
 * - 1 single row (span 2 + span 1 + span 1 = 4 columns):
 *   1. Combined HCMC Weather + Studio Clock (2-col @shofik_hasan Bento Widget UI + Dual Light/Dark Glass Icons)
 *   2. Quick To-Do (Editorial Things-style checklist with progress bar & bottom quick-add)
 *   3. Class Timer (Countdown timer with presets + Web Audio bell)
 * - Live Ho Chi Minh City weather via keyless Open-Meteo API with 15-min localStorage cache.
 */

import { escapeHtml } from '../lib/markdown.js';
import { t } from '../lib/i18n.js';
import { renderAdaptiveWeatherIcon } from '../lib/weatherIcons.js';
import { computeClassStatus, fetchClassesData } from '../lib/classes.js';

const STORAGE_WEATHER_KEY = 'dk_hcmc_weather_v3';
const STORAGE_TODO_KEY = 'dk_quick_todo_v1';

const WEATHER_TTL_MS = 15 * 60 * 1000;
const HCMC_API_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=10.8231&longitude=106.6297&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,uv_index,is_day&hourly=temperature_2m,precipitation,precipitation_probability,uv_index&daily=temperature_2m_max,temperature_2m_min,uv_index_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=2';

const WEATHER_FX_CYCLE = [
  'live',
  'sunny',
  'partly-cloudy',
  'overcast',
  'slight-rain',
  'heavy-rain',
  'storm',
  'fog',
  'partly-cloudy-night',
  'clear-night'
];

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getHcmcClockParts(lang = 'en') {
  const now = new Date();
  const buildParts = (hh, mm, ss, day, month, weekdayFull) => {
    const h24 = Number(hh);
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return {
      hh,
      mm,
      ss,
      time12: `${String(h12).padStart(2, '0')}:${mm}`,
      ampm,
      monthUpper: String(month || 'NOV').toUpperCase(),
      dayPadded: String(day || '01').padStart(2, '0'),
      monthDay: `${month || 'Nov'} ${String(day || '01').padStart(2, '0')}`,
      weekdayFull: weekdayFull || 'Saturday'
    };
  };

  try {
    const timeFmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const parts = timeFmt.formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type)?.value || '00';
    const hh = get('hour') === '24' ? '00' : get('hour');
    const mm = get('minute');
    const ss = get('second');
    const dateFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: 'numeric',
      month: 'short'
    });
    const dParts = dateFmt.formatToParts(now);
    const dGet = (type) => dParts.find((p) => p.type === type)?.value || '';
    const wdFmt = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      weekday: 'long'
    });
    return buildParts(hh, mm, ss, dGet('day') || '28', dGet('month') || 'Nov', wdFmt.format(now));
  } catch {
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return buildParts(hh, mm, ss, String(now.getDate()), 'Nov', 'Saturday');
  }
}

function describeWmoCode(code) {
  const c = Number(code);
  if (c === 0) return t('dwWmoClear');
  if (c === 1) return t('dwWmoMostlyClear');
  if (c === 2) return t('dwWmoPartlyCloudy');
  if (c === 3) return t('dwWmoOvercast');
  if (c === 45 || c === 48) return t('dwWmoFog');
  if (c >= 51 && c <= 57) return t('dwWmoDrizzle');
  if (c === 61 || c === 63 || c === 80 || c === 81) return t('dwFxSlightRain');
  if ((c >= 65 && c <= 67) || c === 82) return t('dwFxHeavyRain');
  if (c >= 95) return t('dwWmoStorm');
  return t('dwWmoPartlyCloudy');
}

function resolveLiveSceneKind(code, isDay) {
  const c = Number(code);
  if (c >= 95) return 'storm';
  if ((c >= 65 && c <= 67) || c === 82) return 'heavy-rain';
  if ((c >= 51 && c <= 64) || c === 80 || c === 81) return 'slight-rain';
  if (c === 45 || c === 48) return 'fog';
  if (c === 0 || c === 1) return isDay === false ? 'clear-night' : 'sunny';
  if (c === 3) return 'overcast';
  return isDay === false ? 'partly-cloudy-night' : 'partly-cloudy';
}

export function createDashboardWidgets({ getLang, onOpenClasses } = {}) {
  let weatherFxMode = 'live';
  let boundRoot = null;
  let tickInterval = null;
  let fetchInFlight = false;
  let todoAdding = false;
  let statsState = {
    loaded: false,
    classesCount: 0,
    activeCount: 0,
    upcomingCount: 0,
    studentsCount: 0
  };

  let weatherState = {
    status: 'idle',
    fetchedAt: 0,
    data: null
  };
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_WEATHER_KEY) || 'null');
    if (cached && cached.data && typeof cached.fetchedAt === 'number') {
      weatherState = {
        status: 'ready',
        fetchedAt: cached.fetchedAt,
        data: cached.data
      };
    }
  } catch {}

  function loadTodos() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_TODO_KEY) || 'null');
      if (Array.isArray(raw)) {
        return raw
          .slice(0, 20)
          .map((it) => ({
            id: String(it.id || Date.now() + Math.random()),
            text: String(it.text || '').trim(),
            done: Boolean(it.done)
          }))
          .filter((it) => it.text.length > 0);
      }
    } catch {}
    const isEn = typeof getLang === 'function' && getLang() === 'en';
    return [
      { id: 't1', text: isEn ? 'Prep next slide deck' : 'Chuẩn bị deck buổi tới', done: false },
      { id: 't2', text: isEn ? 'Review student Writing' : 'Chấm bài Writing học viên', done: false }
    ];
  }
  let todoItems = loadTodos();

  function saveTodos() {
    try {
      localStorage.setItem(STORAGE_TODO_KEY, JSON.stringify(todoItems));
    } catch {}
  }

  function applyStatsSnapshot(classes, students) {
    const clsList = Array.isArray(classes) ? classes : [];
    const stuList = Array.isArray(students) ? students : [];
    let activeCount = 0;
    let upcomingCount = 0;
    for (const cls of clsList) {
      const st = computeClassStatus(cls);
      if (st === 'active') activeCount += 1;
      else if (st === 'upcoming') upcomingCount += 1;
    }
    statsState = {
      loaded: true,
      classesCount: clsList.length,
      activeCount,
      upcomingCount,
      studentsCount: stuList.length
    };
    refreshWidgetsDom();
  }

  async function fetchStatsSummary() {
    try {
      const { classes, students } = await fetchClassesData();
      applyStatsSnapshot(classes, students);
    } catch {}
  }

  function extractWeatherSummary(raw) {
    if (!raw || !raw.current) return null;
    const cur = raw.current;
    const daily = raw.daily || {};
    const hourly = raw.hourly || {};
    const times = Array.isArray(hourly.time) ? hourly.time : [];
    const probs = Array.isArray(hourly.precipitation_probability) ? hourly.precipitation_probability : [];

    let hcmcHourKey = '';
    try {
      const kp = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const kg = (tp) => kp.find((p) => p.type === tp)?.value || '00';
      const hr = kg('hour') === '24' ? '00' : kg('hour');
      hcmcHourKey = `${kg('year')}-${kg('month')}-${kg('day')}T${hr}`;
    } catch {
      const { hh } = getHcmcClockParts();
      hcmcHourKey = `${getTodayDateStr()}T${hh}`;
    }
    let startIdx = times.findIndex((iso) => String(iso).slice(0, 13) >= hcmcHourKey);
    if (startIdx < 0) startIdx = 0;

    const rainProbNow = Math.round(Number(probs[startIdx] ?? 0));

    return {
      temp: Math.round(Number(cur.temperature_2m ?? 28)),
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 72)),
      wind: Math.round(Number(cur.wind_speed_10m ?? 9)),
      uv: Number(cur.uv_index ?? daily.uv_index_max?.[0] ?? 4).toFixed(1),
      rainProb: Number.isFinite(rainProbNow) ? Math.max(0, Math.min(100, rainProbNow)) : 0,
      code: Number(cur.weather_code ?? 2),
      isDay: cur.is_day !== 0
    };
  }

  async function fetchWeather(force = false) {
    const now = Date.now();
    if (fetchInFlight) return;
    if (!force && weatherState.data && now - weatherState.fetchedAt < WEATHER_TTL_MS) {
      return;
    }
    fetchInFlight = true;
    weatherState.status = weatherState.data ? 'ready' : 'loading';
    try {
      const resp = await fetch(HCMC_API_URL, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const parsed = extractWeatherSummary(json);
      if (!parsed) throw new Error('Invalid Open-Meteo payload');
      weatherState = {
        status: 'ready',
        fetchedAt: Date.now(),
        data: parsed
      };
      try {
        localStorage.setItem(STORAGE_WEATHER_KEY, JSON.stringify({ fetchedAt: weatherState.fetchedAt, data: parsed }));
      } catch {}
    } catch {
      if (!weatherState.data) {
        weatherState.status = 'offline';
      }
    } finally {
      fetchInFlight = false;
      refreshWidgetsDom();
    }
  }

  function getActiveWeatherScene(w) {
    if (weatherFxMode !== 'live') return weatherFxMode;
    return w ? resolveLiveSceneKind(w.code, w.isDay) : 'partly-cloudy';
  }

  function getSceneTitle(sceneKind, w) {
    if (weatherFxMode === 'live' && w) return describeWmoCode(w.code);
    if (sceneKind === 'sunny') return t('dwFxSunny');
    if (sceneKind === 'overcast') return t('dwFxOvercast');
    if (sceneKind === 'slight-rain') return t('dwFxSlightRain');
    if (sceneKind === 'heavy-rain') return t('dwFxHeavyRain');
    if (sceneKind === 'storm') return t('dwWmoStorm');
    if (sceneKind === 'fog') return t('dwWmoFog');
    if (sceneKind === 'partly-cloudy-night') return t('dwFxPartlyNight');
    if (sceneKind === 'clear-night') return t('dwFxClearNight');
    return t('dwFxCloudy');
  }

  function renderMinimalAnalogDialSvg(clk) {
    const minDeg = ((Number(clk.mm) + Number(clk.ss) / 60) * 6).toFixed(2);
    const hourDeg = (((Number(clk.hh) % 12) + Number(clk.mm) / 60) * 30).toFixed(2);

    return `
      <svg viewBox="0 0 100 100" class="dw-wxc-dial-svg" aria-hidden="true">
        <circle cx="50" cy="50" r="43" class="dw-wxc-dial-face" stroke="#F6B72B" stroke-width="6.5"/>
        <g data-dw-hour-hand transform="rotate(${hourDeg} 50 50)">
          <line x1="50" y1="50" x2="50" y2="28" class="dw-wxc-dial-hr" stroke-width="5.2" stroke-linecap="round"/>
        </g>
        <g data-dw-min-hand transform="rotate(${minDeg} 50 50)">
          <line x1="50" y1="50" x2="50" y2="22" class="dw-wxc-dial-min" stroke-width="4.4" stroke-linecap="round"/>
        </g>
        <circle cx="50" cy="50" r="4.6" class="dw-wxc-dial-dot"/>
      </svg>
    `;
  }

  function renderWeatherClockCard() {
    const w = weatherState.data;
    const lang = typeof getLang === 'function' ? getLang() : 'vi';
    const clk = getHcmcClockParts(lang);
    const temp = Number.isFinite(w?.temp) ? w.temp : 28;

    const sceneKind = getActiveWeatherScene(w);
    const condLabel =
      w || weatherFxMode !== 'live'
        ? getSceneTitle(sceneKind, w)
        : weatherState.status === 'offline'
          ? t('dwWeatherOffline')
          : t('dwWeatherLoading');

    return `
      <div class="dw-card dw-wxclock is-scene-${escapeHtml(sceneKind)}" data-widget-id="weather-clock-hcmc">
        <div class="dw-wxc-left">
          <button type="button" class="dw-wx-ref-btn" data-dw-refresh-weather title="${escapeHtml(t('dwRefreshWeather'))}" aria-label="${escapeHtml(t('dwRefreshWeather'))}">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 8a5.5 5.5 0 1 1-1.4-3.67"/><path d="M13.5 2.7v2.8h-2.8"/></svg>
          </button>
          <div class="dw-wxc-left-top">
            <button type="button" class="dw-wxc-scene-btn" data-dw-cycle-fx title="${escapeHtml(t('dwFxHint'))}">
              ${renderAdaptiveWeatherIcon(sceneKind)}
              <span class="dw-wxc-cond">${escapeHtml(condLabel)}</span>
            </button>
          </div>

          <div class="dw-wxc-temp">${w ? `${temp}°` : '--°'}</div>

          <div class="dw-wxc-left-foot">
            <span class="dw-wxc-city">Ho Chi Minh</span>
          </div>
        </div>

        <div class="dw-wxc-right">
          <div class="dw-wxc-dial-wrap">
            ${renderMinimalAnalogDialSvg(clk)}
          </div>
          <div class="dw-wxc-digital">
            <span class="dw-wxc-dig-hm" data-dw-clock-time12>${clk.time12}</span>
            <span class="dw-wxc-dig-sep" aria-hidden="true"></span>
            <span class="dw-wxc-dig-ampm" data-dw-clock-ampm>${clk.ampm}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderTodoCard() {
    const lang = typeof getLang === 'function' ? getLang() : 'vi';
    const clk = getHcmcClockParts(lang);
    const pendingCount = todoItems.filter((it) => !it.done).length;
    const countLabel =
      lang === 'vi'
        ? `${pendingCount} việc`
        : `${pendingCount} ${pendingCount === 1 ? 'task' : 'tasks'}`;

    return `
      <div class="dw-card dw-todo-bento" data-widget-id="quick-todo">
        <div class="dw-td-hero">
          <div class="dw-td-date" data-dw-todo-date>${escapeHtml(clk.monthDay)}</div>
          <div class="dw-td-hero-foot">
            <div class="dw-td-weekday" data-dw-todo-weekday>${escapeHtml(clk.weekdayFull)}</div>
            <div class="dw-td-count">${escapeHtml(countLabel)}</div>
          </div>
        </div>

        <div class="dw-td-pane">
          <div class="dw-td-kicker">${escapeHtml(t('dwTodoTitle'))}</div>
          <div class="dw-td-list">
            ${
              todoItems.length === 0
                ? `<div class="dw-td-empty">${escapeHtml(t('dwTodoEmpty'))}</div>`
                : todoItems
                    .map((it, idx) => {
                      const barTone = idx % 4;
                      return `
                        <div class="dw-td-row ${it.done ? 'is-done' : ''}">
                          <span class="dw-td-bar is-c${barTone}" aria-hidden="true"></span>
                          <button type="button" class="dw-td-item-btn" data-dw-todo-toggle="${escapeHtml(it.id)}">
                            <span class="dw-td-txt">${escapeHtml(it.text)}</span>
                          </button>
                          <button type="button" class="dw-td-del" data-dw-todo-del="${escapeHtml(it.id)}" aria-label="Delete">×</button>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>

          ${
            todoAdding
              ? `<form class="dw-td-add-bar" data-dw-todo-form>
                  <input type="text" class="dw-td-input" data-dw-todo-input placeholder="${escapeHtml(t('dwTodoPh'))}" maxlength="80" autocomplete="off">
                  <button type="submit" class="dw-td-submit" aria-label="Add">+</button>
                </form>`
              : `<button type="button" class="dw-td-fab" data-dw-todo-open-add title="${escapeHtml(t('dwTodoPh'))}" aria-label="Add task">+</button>`
          }
        </div>
      </div>
    `;
  }

  function renderClassesStatsCard() {
    const isVi = (typeof getLang === 'function' ? getLang() : 'vi') === 'vi';
    const clsSub = !statsState.loaded
      ? (isVi ? 'Đang tải...' : 'Loading...')
      : statsState.activeCount > 0
        ? (isVi ? `${statsState.activeCount} đang học` : `${statsState.activeCount} active`)
        : statsState.upcomingCount > 0
          ? (isVi ? `${statsState.upcomingCount} sắp mở` : `${statsState.upcomingCount} upcoming`)
          : (isVi ? 'Quản lý lớp' : 'Manage classes');

    return `
      <div
        class="dw-card dw-stats-bento"
        data-widget-id="classes-stats"
        data-dw-open-classes
        role="button"
        tabindex="0"
        title="${escapeHtml(t('clsTitle'))}"
      >
        <div class="dw-st-tile is-classes">
          <div class="dw-st-head">
            <span class="dw-st-ico" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 3.6A1.6 1.6 0 0 1 4.4 2h8.8v11H4.4a1.6 1.6 0 0 0-1.6 1.6V3.6Z"/><path d="M2.8 13a1.6 1.6 0 0 1 1.6-1.6h8.8"/></svg>
            </span>
            <span class="dw-st-lbl">${escapeHtml(isVi ? 'Lớp học' : 'Classes')}</span>
          </div>
          <div class="dw-st-num">${statsState.classesCount}</div>
          <div class="dw-st-sub">${escapeHtml(clsSub)}</div>
        </div>

        <div class="dw-st-tile is-students">
          <div class="dw-st-head">
            <span class="dw-st-ico" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5.5" r="2.2"/><path d="M2.2 13a3.8 3.8 0 0 1 7.6 0"/><circle cx="11.4" cy="6.2" r="1.7"/><path d="M10.7 13h3.1a2.7 2.7 0 0 0-3-2.7"/></svg>
            </span>
            <span class="dw-st-lbl">${escapeHtml(isVi ? 'Học viên' : 'Students')}</span>
          </div>
          <div class="dw-st-num">${statsState.studentsCount}</div>
          <div class="dw-st-sub">${escapeHtml(isVi ? 'Tổng danh bạ' : 'Total enrolled')}</div>
        </div>
      </div>
    `;
  }

  function renderInnerHtml() {
    return `
      <div class="dash-widgets-bento">
        ${renderWeatherClockCard()}
        ${renderTodoCard()}
        ${renderClassesStatsCard()}
      </div>
    `;
  }

  function renderSection() {
    return `<section class="dash-sec dash-sec-a" data-dw-section aria-label="${escapeHtml(t('dashSecWidgets'))}">${renderInnerHtml()}</section>`;
  }

  function refreshWidgetsDom() {
    if (!boundRoot) return;
    const sec = boundRoot.querySelector('[data-dw-section]');
    if (!sec) return;
    sec.innerHTML = renderInnerHtml();
    bindSectionEvents(sec);
  }

  function patchLiveTicks() {
    if (!boundRoot) return;
    const sec = boundRoot.querySelector('[data-dw-section]');
    if (!sec) return;
    const lang = typeof getLang === 'function' ? getLang() : 'vi';
    const clk = getHcmcClockParts(lang);
    sec.querySelectorAll('[data-dw-clock-time12]').forEach((el) => {
      if (el.textContent !== clk.time12) el.textContent = clk.time12;
    });
    sec.querySelectorAll('[data-dw-clock-ampm]').forEach((el) => {
      if (el.textContent !== clk.ampm) el.textContent = clk.ampm;
    });
    sec.querySelectorAll('[data-dw-todo-date]').forEach((el) => {
      if (el.textContent !== clk.monthDay) el.textContent = clk.monthDay;
    });
    sec.querySelectorAll('[data-dw-todo-weekday]').forEach((el) => {
      if (el.textContent !== clk.weekdayFull) el.textContent = clk.weekdayFull;
    });

    const minDeg = ((Number(clk.mm) + Number(clk.ss) / 60) * 6).toFixed(2);
    const hourDeg = (((Number(clk.hh) % 12) + Number(clk.mm) / 60) * 30).toFixed(2);
    sec.querySelectorAll('[data-dw-hour-hand]').forEach((g) => {
      g.setAttribute('transform', `rotate(${hourDeg} 50 50)`);
    });
    sec.querySelectorAll('[data-dw-min-hand]').forEach((g) => {
      g.setAttribute('transform', `rotate(${minDeg} 50 50)`);
    });
  }

  function ensureTicker() {
    if (tickInterval) return;
    tickInterval = setInterval(() => {
      patchLiveTicks();
    }, 1000);
  }

  function bindSectionEvents(sec) {
    sec.querySelector('[data-dw-refresh-weather]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      weatherFxMode = 'live';
      fetchWeather(true);
    });

    sec.querySelectorAll('[data-dw-cycle-fx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = WEATHER_FX_CYCLE.indexOf(weatherFxMode);
        weatherFxMode = WEATHER_FX_CYCLE[(idx + 1) % WEATHER_FX_CYCLE.length];
        refreshWidgetsDom();
      });
    });

    sec.querySelector('[data-dw-todo-open-add]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      todoAdding = true;
      refreshWidgetsDom();
      boundRoot?.querySelector('[data-dw-todo-input]')?.focus();
    });

    const todoInp = sec.querySelector('[data-dw-todo-input]');
    todoInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        todoAdding = false;
        refreshWidgetsDom();
      }
    });
    todoInp?.addEventListener('blur', () => {
      setTimeout(() => {
        if (todoAdding && !boundRoot?.querySelector('[data-dw-todo-input]')?.value?.trim()) {
          todoAdding = false;
          refreshWidgetsDom();
        }
      }, 150);
    });

    sec.querySelector('[data-dw-todo-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = sec.querySelector('[data-dw-todo-input]');
      const val = (inp?.value || '').trim();
      if (!val) {
        todoAdding = false;
        refreshWidgetsDom();
        return;
      }
      todoItems.unshift({
        id: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        text: val,
        done: false
      });
      if (todoItems.length > 20) todoItems.length = 20;
      saveTodos();
      todoAdding = false;
      refreshWidgetsDom();
    });

    sec.querySelectorAll('[data-dw-todo-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.dwTodoToggle;
        const found = todoItems.find((it) => it.id === id);
        if (!found) return;
        found.done = !found.done;
        saveTodos();
        refreshWidgetsDom();
      });
    });

    sec.querySelectorAll('[data-dw-todo-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.dwTodoDel;
        todoItems = todoItems.filter((it) => it.id !== id);
        saveTodos();
        refreshWidgetsDom();
      });
    });

    const statsCard = sec.querySelector('[data-dw-open-classes]');
    statsCard?.addEventListener('click', () => {
      onOpenClasses?.('');
    });
    statsCard?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpenClasses?.('');
      }
    });
  }

  function handleClassesUpdated(e) {
    if (!boundRoot) return;
    if (e?.detail && Array.isArray(e.detail.classes) && Array.isArray(e.detail.students)) {
      applyStatsSnapshot(e.detail.classes, e.detail.students);
    } else {
      fetchStatsSummary();
    }
  }

  function bind(wsEl) {
    boundRoot = wsEl;
    const sec = wsEl?.querySelector('[data-dw-section]');
    if (sec) bindSectionEvents(sec);
    window.removeEventListener('dk-classes-updated', handleClassesUpdated);
    window.addEventListener('dk-classes-updated', handleClassesUpdated);
    ensureTicker();
    fetchWeather(false);
    fetchStatsSummary();
  }

  function unmount() {
    window.removeEventListener('dk-classes-updated', handleClassesUpdated);
    if (tickInterval) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
    boundRoot = null;
  }

  return {
    renderSection,
    bind,
    unmount
  };
}
