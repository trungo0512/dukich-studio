import { dkFetch } from './apiClient.js';

export const DAY_OPTIONS = [
  { id: 'Mon', vi: 'T2', en: 'Mon' },
  { id: 'Tue', vi: 'T3', en: 'Tue' },
  { id: 'Wed', vi: 'T4', en: 'Wed' },
  { id: 'Thu', vi: 'T5', en: 'Thu' },
  { id: 'Fri', vi: 'T6', en: 'Fri' },
  { id: 'Sat', vi: 'T7', en: 'Sat' },
  { id: 'Sun', vi: 'CN', en: 'Sun' }
];

const DAY_LABEL_VI = Object.fromEntries(DAY_OPTIONS.map((d) => [d.id, d.vi]));
const DAY_LABEL_EN = Object.fromEntries(DAY_OPTIONS.map((d) => [d.id, d.en]));

export const TIME_OPTIONS_AMPM = (() => {
  const list = [];
  const formatSlot = (h24, min) => {
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(min).padStart(2, '0')} ${period}`;
  };
  for (let offset = 0; offset < 24; offset += 1) {
    const h24 = (6 + offset) % 24;
    for (const min of [0, 15, 30, 45]) {
      list.push(formatSlot(h24, min));
    }
  }
  return list;
})();

export function parseDisplayDateToIso(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  let y = 0;
  let m = 0;
  let d = 0;
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dmyMatch) {
    d = Number(dmyMatch[1]);
    m = Number(dmyMatch[2]);
    y = Number(dmyMatch[3]);
  } else if (isoMatch) {
    y = Number(isoMatch[1]);
    m = Number(isoMatch[2]);
    d = Number(isoMatch[3]);
  } else {
    return '';
  }
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return '';
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatDisplayDate(val) {
  const iso = parseDisplayDateToIso(val);
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function computeClassStatus(cls) {
  if (!cls) return 'active';
  if (cls.archived) return 'archived';

  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');

  if (cls.startDate && today < cls.startDate) return 'upcoming';
  if (cls.endDate && today > cls.endDate) return 'completed';
  return 'active';
}

export function formatTimeSlots(timeSlots, lang = 'vi') {
  if (!Array.isArray(timeSlots) || timeSlots.length === 0) return '';
  const map = lang === 'vi' ? DAY_LABEL_VI : DAY_LABEL_EN;
  return timeSlots
    .map((slot) => {
      if (!slot || typeof slot !== 'object') return '';
      const daysText = Array.isArray(slot.days) && slot.days.length > 0
        ? slot.days.map((d) => map[d] || d).join(', ')
        : '';
      const start = String(slot.startTime || '').trim();
      const end = String(slot.endTime || '').trim();
      const timeText = start && end ? `${start} - ${end}` : start || end;
      if (daysText && timeText) return `${daysText} · ${timeText}`;
      return daysText || timeText;
    })
    .filter(Boolean)
    .join(' | ');
}

export async function fetchClassesData() {
  const resp = await dkFetch('/@api/classes');
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Cannot load classes.');
  }
  return {
    classes: Array.isArray(data.classes) ? data.classes : [],
    students: Array.isArray(data.students) ? data.students : []
  };
}

export async function saveClassItem(payload) {
  const resp = await dkFetch('/@api/classes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Cannot save class.');
  }
  return {
    item: data.item,
    classes: Array.isArray(data.classes) ? data.classes : [],
    students: Array.isArray(data.students) ? data.students : []
  };
}

export async function deleteClassItem(id) {
  const resp = await dkFetch(`/@api/classes?id=${encodeURIComponent(String(id || ''))}`, {
    method: 'DELETE'
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Cannot delete class.');
  }
  return {
    classes: Array.isArray(data.classes) ? data.classes : [],
    students: Array.isArray(data.students) ? data.students : []
  };
}

export async function saveStudentItem(payload) {
  const resp = await dkFetch('/@api/students', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Cannot save student.');
  }
  return {
    item: data.item,
    classes: Array.isArray(data.classes) ? data.classes : [],
    students: Array.isArray(data.students) ? data.students : []
  };
}

export async function deleteStudentItem(id) {
  const resp = await dkFetch(`/@api/students?id=${encodeURIComponent(String(id || ''))}`, {
    method: 'DELETE'
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Cannot delete student.');
  }
  return {
    classes: Array.isArray(data.classes) ? data.classes : [],
    students: Array.isArray(data.students) ? data.students : []
  };
}
