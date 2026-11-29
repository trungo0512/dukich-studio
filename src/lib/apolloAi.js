import { getPublicDecks } from './decks.js';
import { getAllNotes, fetchAllNotes } from './notes.js';
import { getAllCourseBooks, fetchAllCourseBooks } from './books.js';
import { computeClassStatus, fetchClassesData, formatDisplayDate, formatTimeSlots } from './classes.js';
import { sanitizeNoDashes } from './apolloSanitizer.js';
import { dkFetch } from './apiClient.js';

const LEGACY_STORAGE_KEY = 'dk-studio-apollo-config-v1';

export const APOLLO_PROVIDERS = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini / Gemma',
    defaultModel: 'gemini-3.5-flash-lite',
    models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemma-4-26b-a4b-it'],
    modelOptions: [
      { id: 'gemini-3.5-flash-lite', hint: 'Recommended - Fast & lightweight' },
      { id: 'gemini-3.1-flash-lite', hint: 'Balanced flash-lite option' },
      { id: 'gemma-4-26b-a4b-it', hint: 'Gemma 4 26B MoE - Open-weights copilot' }
    ],
    requiresKey: true,
    supportsBaseUrl: false,
    keyPlaceholder: 'AIza...'
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama (Local AI)',
    defaultModel: 'llama3.2',
    defaultBaseUrl: 'http://localhost:11434/v1',
    models: ['llama3.2', 'qwen2.5:14b', 'gemma3:12b', 'deepseek-r1:8b'],
    modelOptions: [
      { id: 'llama3.2', hint: 'Fast general local model' },
      { id: 'qwen2.5:14b', hint: 'Strong multilingual & IELTS helper' },
      { id: 'gemma3:12b', hint: 'Google Gemma local weights' },
      { id: 'deepseek-r1:8b', hint: 'Step-by-step reasoning' }
    ],
    requiresKey: false,
    hideApiKey: true,
    isLocal: true,
    supportsBaseUrl: true,
    keyPlaceholder: 'Not required for Ollama',
    baseUrlPlaceholder: 'http://localhost:11434/v1'
  },
  lmstudio: {
    id: 'lmstudio',
    label: 'LM Studio (Local AI)',
    defaultModel: 'local-model',
    defaultBaseUrl: 'http://localhost:1234/v1',
    models: ['local-model'],
    modelOptions: [
      { id: 'local-model', hint: 'Currently loaded LM Studio model' }
    ],
    requiresKey: false,
    hideApiKey: true,
    isLocal: true,
    supportsBaseUrl: true,
    keyPlaceholder: 'Not required for LM Studio',
    baseUrlPlaceholder: 'http://localhost:1234/v1'
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    modelOptions: [
      { id: 'gpt-4o-mini', hint: 'Fast & economical' },
      { id: 'gpt-4.1-mini', hint: 'Sharp structured writing' },
      { id: 'gpt-4o', hint: 'High-quality versatile' }
    ],
    requiresKey: true,
    supportsBaseUrl: false,
    keyPlaceholder: 'sk-...'
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    defaultModel: 'claude-3-5-sonnet-latest',
    models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-sonnet-4-20250514'],
    modelOptions: [
      { id: 'claude-3-5-sonnet-latest', hint: 'Natural editorial writing' },
      { id: 'claude-3-5-haiku-latest', hint: 'Fast & concise' },
      { id: 'claude-sonnet-4-20250514', hint: 'Latest Sonnet flagship' }
    ],
    requiresKey: true,
    supportsBaseUrl: false,
    keyPlaceholder: 'sk-ant-...'
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI-Compatible / Ollama)',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'deepseek-chat', 'qwen2.5:14b'],
    modelOptions: [
      { id: 'llama-3.3-70b-versatile', hint: 'Groq / OpenAI-compatible' },
      { id: 'deepseek-chat', hint: 'DeepSeek API' },
      { id: 'qwen2.5:14b', hint: 'Local Ollama' }
    ],
    requiresKey: false,
    supportsBaseUrl: true,
    keyPlaceholder: 'sk-... (optional for local Ollama)',
    baseUrlPlaceholder: 'https://api.groq.com/openai/v1'
  }
};

export const APOLLO_QUICK_PRESETS = [
  { id: 'gemini', provider: 'gemini', label: 'Gemini Cloud', badge: 'Cloud' },
  { id: 'ollama', provider: 'ollama', label: 'Ollama', badge: 'Local' },
  { id: 'lmstudio', provider: 'lmstudio', label: 'LM Studio', badge: 'Local' }
];

function defaultConfig() {
  return {
    provider: 'gemini',
    model: APOLLO_PROVIDERS.gemini.defaultModel,
    baseUrl: '',
    storageScope: 'local',
    hasKey: false,
    maskedKey: ''
  };
}

function normalizePublicConfig(raw) {
  const base = defaultConfig();
  if (!raw || typeof raw !== 'object') return base;
  const provider = APOLLO_PROVIDERS[raw.provider] ? raw.provider : 'gemini';
  const spec = APOLLO_PROVIDERS[provider];
  return {
    provider,
    model: String(raw.model || '').trim() || spec.defaultModel,
    baseUrl: String(raw.baseUrl || '').trim() || spec.defaultBaseUrl || '',
    storageScope: raw.storageScope === 'session' ? 'session' : 'local',
    hasKey: Boolean(raw.hasKey),
    maskedKey: String(raw.maskedKey || '').trim()
  };
}

let cachedVaultConfig = defaultConfig();
let vaultInitPromise = null;

function notifyConfigChanged(cfg = cachedVaultConfig) {
  window.dispatchEvent(
    new CustomEvent('apollo-config-changed', { detail: { configured: hasUsableApolloKey(cfg) } })
  );
}

function scrubLegacyBrowserStorage() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {}
  try {
    sessionStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {}
}

function readLegacyBrowserConfig() {
  for (const [store, scope] of [
    [() => sessionStorage.getItem(LEGACY_STORAGE_KEY), 'session'],
    [() => localStorage.getItem(LEGACY_STORAGE_KEY), 'local']
  ]) {
    try {
      const raw = store();
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && String(parsed.apiKey || '').trim()) {
        return {
          provider: parsed.provider || 'gemini',
          model: parsed.model || APOLLO_PROVIDERS.gemini.defaultModel,
          baseUrl: parsed.baseUrl || '',
          storageScope: parsed.storageScope || scope,
          apiKey: String(parsed.apiKey).trim()
        };
      }
    } catch {}
  }
  return null;
}

export async function initApolloVaultConfig() {
  if (vaultInitPromise) return vaultInitPromise;
  vaultInitPromise = (async () => {
    const legacy = readLegacyBrowserConfig();
    if (legacy) {
      try {
        const migResp = await dkFetch('/@api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(legacy)
        });
        const migData = await migResp.json().catch(() => ({}));
        if (migResp.ok && migData.ok && migData.config) {
          cachedVaultConfig = normalizePublicConfig(migData.config);
          scrubLegacyBrowserStorage();
          notifyConfigChanged(cachedVaultConfig);
          return loadApolloConfig();
        }
      } catch {}
    }
    scrubLegacyBrowserStorage();

    try {
      const resp = await dkFetch('/@api/ai/config', { cache: 'no-store' });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok && data.config) {
        cachedVaultConfig = normalizePublicConfig(data.config);
        notifyConfigChanged(cachedVaultConfig);
      }
    } catch {}
    return loadApolloConfig();
  })();
  return vaultInitPromise;
}

export async function refreshApolloVaultConfig() {
  vaultInitPromise = null;
  return initApolloVaultConfig();
}

export function loadApolloConfig() {
  return { ...cachedVaultConfig };
}

export async function saveApolloConfig(nextCfg) {
  const provider = APOLLO_PROVIDERS[nextCfg?.provider] ? nextCfg.provider : 'gemini';
  const spec = APOLLO_PROVIDERS[provider];
  const body = {
    provider,
    model: String(nextCfg?.model || '').trim() || spec.defaultModel,
    baseUrl: String(nextCfg?.baseUrl || '').trim(),
    storageScope: nextCfg?.storageScope === 'session' ? 'session' : 'local'
  };
  const suppliedKey = typeof nextCfg?.apiKey === 'string' ? nextCfg.apiKey.trim() : '';
  if (suppliedKey) body.apiKey = suppliedKey;

  const resp = await dkFetch('/@api/ai/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok || !data.config) {
    throw new Error(sanitizeNoDashes(data.error || 'Cannot save Apollo vault settings.'));
  }
  cachedVaultConfig = normalizePublicConfig(data.config);
  scrubLegacyBrowserStorage();
  notifyConfigChanged(cachedVaultConfig);
  return loadApolloConfig();
}

export async function clearApolloKey() {
  const resp = await dkFetch('/@api/ai/key', { method: 'DELETE' });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok || !data.config) {
    throw new Error(sanitizeNoDashes(data.error || 'Cannot clear Apollo key.'));
  }
  cachedVaultConfig = normalizePublicConfig(data.config);
  scrubLegacyBrowserStorage();
  notifyConfigChanged(cachedVaultConfig);
  return loadApolloConfig();
}

export function hasUsableApolloKey(cfg = loadApolloConfig()) {
  const spec = APOLLO_PROVIDERS[cfg.provider] || APOLLO_PROVIDERS.gemini;
  if (!String(cfg.model || '').trim()) return false;
  if (spec.isLocal) {
    const effectiveUrl = String(cfg.baseUrl || spec.defaultBaseUrl || '').trim();
    return /^https?:\/\/.+/i.test(effectiveUrl);
  }
  if (spec.supportsBaseUrl) {
    return /^https?:\/\/.+/i.test(String(cfg.baseUrl || '').trim());
  }
  return Boolean(cfg.hasKey);
}

export function maskApiKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

function mapWmoCodeToLabel(code) {
  const c = Number(code);
  if (c === 0) return 'Clear sky';
  if (c === 1) return 'Mostly clear';
  if (c === 2) return 'Partly cloudy';
  if (c === 3) return 'Overcast';
  if (c === 45 || c === 48) return 'Foggy';
  if (c >= 51 && c <= 57) return 'Light drizzle';
  if (c === 61 || c === 63 || c === 80 || c === 81) return 'Slight rain';
  if ((c >= 65 && c <= 67) || c === 82) return 'Heavy rain';
  if (c >= 95) return 'Thunderstorm';
  return 'Partly cloudy';
}

function readDashboardLiveSnapshot() {
  const now = new Date();
  let date = '';
  let weekday = '';
  let time = '';
  try {
    const dParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).formatToParts(now);
    const getD = (tp) => dParts.find((p) => p.type === tp)?.value || '';
    date = `${getD('day')}/${getD('month')}/${getD('year')}`;
    weekday = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      weekday: 'long'
    }).format(now);
    time = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(now);
  } catch {
    date = now.toLocaleDateString('en-GB');
    weekday = 'Today';
    time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }

  let weather = null;
  try {
    const cached = JSON.parse(localStorage.getItem('dk_hcmc_weather_v3') || 'null');
    if (cached && cached.data && typeof cached.data === 'object') {
      const d = cached.data;
      weather = {
        city: 'Ho Chi Minh',
        tempC: Number.isFinite(Number(d.temp)) ? Number(d.temp) : null,
        condition: mapWmoCodeToLabel(d.code),
        humidity: Number.isFinite(Number(d.humidity)) ? Number(d.humidity) : null,
        rainProb: Number.isFinite(Number(d.rainProb)) ? Number(d.rainProb) : null,
        windKmh: Number.isFinite(Number(d.wind)) ? Number(d.wind) : null,
        uv: d.uv ?? null
      };
    }
  } catch {}

  let taskItems = [];
  try {
    const rawTodos = JSON.parse(localStorage.getItem('dk_quick_todo_v1') || 'null');
    if (Array.isArray(rawTodos)) {
      taskItems = rawTodos
        .slice(0, 20)
        .map((it) => ({
          text: sanitizeNoDashes(String(it?.text || '').trim()).slice(0, 120),
          done: Boolean(it?.done)
        }))
        .filter((it) => it.text.length > 0);
    }
  } catch {}

  const doneCount = taskItems.filter((it) => it.done).length;
  return {
    dateTime: { date, weekday, time },
    weather,
    tasks: {
      total: taskItems.length,
      pending: taskItems.length - doneCount,
      done: doneCount,
      items: taskItems
    }
  };
}

// Build live workspace & dashboard catalog (Decks, Notes, Docs, Classes, Students, Weather, Tasks)
export async function buildWorkspaceCatalogSnapshot({ refresh = false } = {}) {
  const decks = getPublicDecks() || [];
  let notes = getAllNotes() || [];
  let docs = getAllCourseBooks() || [];

  const shouldRefreshContent = refresh || notes.length === 0 || docs.length <= 6;
  const [notesRes, docsRes, classesRes] = await Promise.all([
    shouldRefreshContent ? fetchAllNotes().catch(() => null) : Promise.resolve(null),
    shouldRefreshContent ? fetchAllCourseBooks().catch(() => null) : Promise.resolve(null),
    fetchClassesData().catch(() => ({ classes: [], students: [] }))
  ]);

  if (Array.isArray(notesRes)) notes = notesRes;
  if (Array.isArray(docsRes)) docs = docsRes;

  const classes = Array.isArray(classesRes?.classes) ? classesRes.classes : [];
  const students = Array.isArray(classesRes?.students) ? classesRes.students : [];
  const dashboard = readDashboardLiveSnapshot();

  const classInfoById = new Map();
  const studentCountByClassId = new Map();
  let activeClasses = 0;
  let upcomingClasses = 0;
  let completedClasses = 0;
  let archivedClasses = 0;

  for (const c of classes) {
    if (!c || !c.id) continue;
    classInfoById.set(c.id, {
      code: sanitizeNoDashes(c.code || ''),
      name: sanitizeNoDashes(c.name || '')
    });
    const st = computeClassStatus(c);
    if (st === 'active') activeClasses += 1;
    else if (st === 'upcoming') upcomingClasses += 1;
    else if (st === 'completed') completedClasses += 1;
    else if (st === 'archived') archivedClasses += 1;
  }

  for (const s of students) {
    if (!s || !Array.isArray(s.classIds)) continue;
    for (const cid of s.classIds) {
      studentCountByClassId.set(cid, (studentCountByClassId.get(cid) || 0) + 1);
    }
  }

  return {
    counts: {
      totalClasses: classes.length,
      activeClasses,
      upcomingClasses,
      completedClasses,
      archivedClasses,
      totalStudents: students.length,
      totalDocuments: docs.length,
      totalNotes: notes.length,
      totalDecks: decks.length,
      totalTasks: dashboard.tasks.total,
      pendingTasks: dashboard.tasks.pending
    },
    dashboard,
    classes: classes.slice(0, 50).map((c) => ({
      id: c.id,
      code: sanitizeNoDashes(c.code || ''),
      name: sanitizeNoDashes(c.name || ''),
      status: computeClassStatus(c),
      teacher: sanitizeNoDashes(c.teacher || ''),
      level: sanitizeNoDashes(c.level || ''),
      syllabus: sanitizeNoDashes(c.syllabus || ''),
      location: sanitizeNoDashes(c.location || ''),
      room: sanitizeNoDashes(c.room || ''),
      startDate: formatDisplayDate(c.startDate),
      endDate: formatDisplayDate(c.endDate),
      schedule: sanitizeNoDashes(formatTimeSlots(c.timeSlots, 'en')),
      studentCount: studentCountByClassId.get(c.id) || 0,
      note: sanitizeNoDashes(c.note || '').slice(0, 220)
    })),
    students: students.slice(0, 80).map((s) => {
      const cids = Array.isArray(s.classIds) ? s.classIds : [];
      const classCodes = [];
      const classNames = [];
      for (const cid of cids) {
        const info = classInfoById.get(cid);
        if (!info) continue;
        if (info.code) classCodes.push(info.code);
        if (info.name) classNames.push(info.name);
      }
      return {
        id: s.id,
        name: sanitizeNoDashes(s.name || ''),
        age: s.age || '',
        contact: sanitizeNoDashes(s.contact || ''),
        classCodes,
        classNames,
        entryLevel: sanitizeNoDashes(s.entryLevel || ''),
        targetLevel: sanitizeNoDashes(s.targetLevel || ''),
        note: sanitizeNoDashes(s.note || '').slice(0, 180)
      };
    }),
    docs: docs.slice(0, 60).map((b) => ({
      title: sanitizeNoDashes(b.title),
      level: sanitizeNoDashes(b.level || ''),
      type: sanitizeNoDashes(b.type || ''),
      format: b.format || 'pdf'
    })),
    notes: notes.slice(0, 40).map((n) => ({
      title: sanitizeNoDashes(n.title),
      pageCount: Number(n.pageCount) || 1
    })),
    decks: decks.slice(0, 60).map((d) => ({
      title: sanitizeNoDashes(d.title),
      folder: d.folder,
      subfolder: d.subfolder || '',
      slideCount: Array.isArray(d.slides) ? d.slides.length : 0
    }))
  };
}

export async function testApolloConnection(config) {
  const provider = APOLLO_PROVIDERS[config?.provider] ? config.provider : 'gemini';
  const spec = APOLLO_PROVIDERS[provider];
  const model = String(config?.model || '').trim() || spec.defaultModel;
  const baseUrl = String(config?.baseUrl || spec.defaultBaseUrl || '').trim();
  const apiKey = typeof config?.apiKey === 'string' ? config.apiKey.trim() : '';

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 22000);

  let resp;
  try {
    resp = await dkFetch('/@api/ai/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        model,
        baseUrl,
        ...(apiKey ? { apiKey } : {})
      }),
      signal: ac.signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, message: 'Connection timed out (22s).' };
    }
    return { ok: false, message: sanitizeNoDashes(err?.message || 'Cannot reach local proxy.') };
  } finally {
    clearTimeout(timer);
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    return {
      ok: false,
      message: sanitizeNoDashes(data.error || `HTTP ${resp.status}`)
    };
  }
  return {
    ok: true,
    message: sanitizeNoDashes(data.message || 'Connected')
  };
}

export async function detectLocalAiModels(config = {}) {
  const provider = APOLLO_PROVIDERS[config?.provider] ? config.provider : 'ollama';
  const spec = APOLLO_PROVIDERS[provider];
  const baseUrl = String(config?.baseUrl || spec.defaultBaseUrl || '').trim();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 6000);
  let resp;
  try {
    resp = await dkFetch('/@api/ai/local-models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, baseUrl }),
      signal: ac.signal
    });
  } catch (err) {
    return {
      ok: false,
      reachable: false,
      baseUrl,
      models: [],
      error: sanitizeNoDashes(err?.message || 'Cannot scan local models.')
    };
  } finally {
    clearTimeout(timer);
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    return {
      ok: false,
      reachable: false,
      baseUrl,
      models: [],
      error: sanitizeNoDashes(data.error || `HTTP ${resp.status}`)
    };
  }
  const models = Array.isArray(data.models)
    ? data.models
        .filter((m) => m && m.id)
        .map((m) => ({
          id: String(m.id).trim(),
          hint: sanitizeNoDashes(String(m.hint || 'Detected local model'))
        }))
    : [];
  return {
    ok: true,
    reachable: Boolean(data.reachable),
    baseUrl: data.baseUrl || baseUrl,
    models
  };
}

export async function streamApolloChat({
  messages,
  contextSnapshot = null,
  workspaceCatalog = null,
  signal,
  onDelta,
  onDone,
  onError
}) {
  const cfg = loadApolloConfig();

  let resp;
  try {
    resp = await dkFetch('/@api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: cfg.provider,
        model: cfg.model,
        baseUrl: cfg.baseUrl,
        messages: Array.isArray(messages) ? messages.slice(-14) : [],
        contextSnapshot,
        workspaceCatalog
      }),
      signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') return;
    onError?.(err?.message || 'Cannot connect to Apollo proxy.');
    return;
  }

  if (!resp.ok) {
    const errJson = await resp.json().catch(() => ({}));
    onError?.(sanitizeNoDashes(errJson.error || `Request failed (${resp.status})`));
    return;
  }

  const reader = resp.body?.getReader();
  if (!reader) {
    onError?.('Streaming reader unavailable.');
    return;
  }

  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finished = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        const line = frame
          .split('\n')
          .find((l) => l.startsWith('data: '));
        if (!line) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        let evt;
        try {
          evt = JSON.parse(jsonStr);
        } catch {
          continue;
        }
        if (evt.type === 'delta' && evt.text) {
          onDelta?.(sanitizeNoDashes(evt.text));
        } else if (evt.type === 'error') {
          finished = true;
          onError?.(sanitizeNoDashes(evt.message || 'Apollo error'));
          return;
        } else if (evt.type === 'done') {
          finished = true;
          onDone?.();
          return;
        }
      }
    }
    if (!finished) onDone?.();
  } catch (err) {
    if (err?.name === 'AbortError') return;
    onError?.(err?.message || 'Stream interrupted.');
  }
}
