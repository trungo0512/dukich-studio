import { escapeHtml } from '../lib/markdown.js';
import { BRAND_CONFIG } from '../lib/brand.js';
import { getLang, onLangChange, renderLangToggleButton, t, toggleLang } from '../lib/i18n.js';
import { THEMES, applyGrid, applyTheme, getSavedGrid, getSavedTheme } from '../lib/themes.js';
import {
  DAY_OPTIONS,
  TIME_OPTIONS_AMPM,
  computeClassStatus,
  deleteClassItem,
  deleteStudentItem,
  fetchClassesData,
  formatDisplayDate,
  formatTimeSlots,
  parseDisplayDateToIso,
  saveClassItem,
  saveStudentItem
} from '../lib/classes.js';

const CLS_SVG = {
  back: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8 10 12.5"/></svg>',
  chevronRight: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.8 10.2 8 6 12.2"/></svg>',
  chevronLeft: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.8 5.8 8 10 12.2"/></svg>',
  chevronDown: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 6.2 8 10l3.8-3.8"/></svg>',
  refresh: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M13 7.8A5 5 0 1 1 11.4 4.2"/><path d="M11.8 2.4v2.4H9.4"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.3"/><path d="M10.3 10.3 13.5 13.5"/></svg>',
  filter: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 3.4h11.6L9.6 8.3v4.1l-3.2 1.2V8.3L2.2 3.4Z"/></svg>',
  plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg>',
  edit: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M11.3 2.7a1.5 1.5 0 0 1 2.1 2.1L5.2 13l-2.7.7.7-2.7 8.1-8.3Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 4.4h10.4M6 4.4V3h4v1.4M4.4 4.4l.6 8.4a1 1 0 0 0 1 .9h4a1 1 0 0 0 1-.9l.6-8.4"/></svg>',
  unlink: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="5.6"/><path d="M5.4 8h5.2"/></svg>',
  close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  users: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5.5" r="2.2"/><path d="M2.2 13a3.8 3.8 0 0 1 7.6 0"/><circle cx="11.4" cy="6.2" r="1.7"/><path d="M10.7 13h3.1a2.7 2.7 0 0 0-3-2.7"/></svg>',
  user: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="5.2" r="2.5"/><path d="M3.2 13.4a4.8 4.8 0 0 1 9.6 0"/></svg>',
  clock: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><circle cx="8" cy="8" r="5.6"/><path d="M8 4.8v3.4l2.2 1.3"/></svg>',
  calendar: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><rect x="2.4" y="3.2" width="11.2" height="10.4" rx="1.6"/><path d="M5.2 2v2.4M10.8 2v2.4M2.4 6.4h11.2"/></svg>',
  mapPin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M8 14s4.4-3.7 4.4-7.3a4.4 4.4 0 1 0-8.8 0C3.6 10.3 8 14 8 14Z"/><circle cx="8" cy="6.6" r="1.5"/></svg>',
  book: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 3.6A1.6 1.6 0 0 1 4.4 2h8.8v11H4.4a1.6 1.6 0 0 0-1.6 1.6V3.6Z"/><path d="M2.8 13a1.6 1.6 0 0 1 1.6-1.6h8.8"/></svg>',
  apollo: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M9 2.2 10.6 6.8 15.2 8.4l-4.6 1.6L9 14.6l-1.6-4.6L2.8 8.4l4.6-1.6L9 2.2Z"/><circle cx="14.2" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>'
};

function createDefaultClassDraft() {
  return {
    id: '',
    name: '',
    code: '',
    teacher: '',
    level: '',
    syllabus: '',
    location: '',
    room: '',
    startDate: '',
    endDate: '',
    timeSlots: [{ days: [], startTime: '', endTime: '' }],
    note: '',
    archived: false
  };
}

function createDefaultStudentDraft(preselectedClassIds = []) {
  return {
    id: '',
    name: '',
    age: '',
    contact: '',
    classIds: Array.isArray(preselectedClassIds) ? [...preselectedClassIds] : [],
    entryLevel: '',
    targetLevel: '',
    note: ''
  };
}

export function mountClassesPresenter(
  rootEl,
  { initialClassId = '', onBackToLauncher, onSelectClassUrl, apolloCopilot = null } = {}
) {
  document.body.className = 'paper-grid mode-classes';
  document.title = `${t('clsTitle')} - ${BRAND_CONFIG.pageTitleSuffix}`;
  let activeTheme = applyTheme(getSavedTheme('du-kich'));
  let gridOn = applyGrid(getSavedGrid(true));

  let classes = [];
  let students = [];
  let loading = true;
  let loadError = '';

  let activeTab = 'classes'; // 'classes' | 'students'
  let selectedClassId = String(initialClassId || '').trim();
  let searchQuery = '';

  // Floating multi-condition Filter popover (inspired by reference UI)
  let filterOpen = false;
  let filterRules = []; // { id, join: 'and'|'or', field, op: 'contains'|'is', value }

  // Mutually exclusive Slide-over Drawer: null | 'class' | 'student' | 'enroll'
  let activeDrawer = null;
  let classDraft = createDefaultClassDraft();
  let studentDraft = createDefaultStudentDraft();
  let enrollQuery = '';
  let drawerError = '';
  let drawerBusy = false;

  // In-modal floating pickers (strictly scoped inside dialog, zero native OS popups)
  let openSuggestField = ''; // '' | 'level' | 'syllabus'
  let openCalTarget = ''; // '' | 'start' | 'end'
  let calViewYear = new Date().getFullYear();
  let calViewMonth = new Date().getMonth();
  let openTimeMenuKey = ''; // '' | '<idx>:start' | '<idx>:end'

  let unmounted = false;

  function clearDrawerSubPopups() {
    openSuggestField = '';
    openCalTarget = '';
    openTimeMenuKey = '';
  }

  function generateRandomShortCode() {
    const usedLower = new Set(classes.map((c) => String(c.code || '').trim().toLowerCase()).filter(Boolean));
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    for (let attempt = 0; attempt < 200; attempt += 1) {
      let code = '';
      for (let i = 0; i < 4; i += 1) {
        code += letters[Math.floor(Math.random() * letters.length)];
      }
      if (!usedLower.has(code)) return code;
    }
    return `cls${Math.floor(Math.random() * 9)}`;
  }

  function getSavedUniqueFieldValues(field) {
    const seen = new Set();
    const out = [];
    for (const c of classes) {
      const val = String(c?.[field] || '').trim();
      if (!val) continue;
      const key = val.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(val);
    }
    return out;
  }

  function makeRuleId() {
    return `flt_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getSelectedClass() {
    if (!selectedClassId) return null;
    return classes.find((c) => c.id === selectedClassId) || null;
  }

  function getFilterFieldOptions() {
    const isVi = getLang() === 'vi';
    if (activeTab === 'classes' && !selectedClassId) {
      return [
        { value: 'name', label: isVi ? 'Tên / Mã lớp' : 'Class / Code' },
        { value: 'level', label: 'Level' },
        { value: 'teacher', label: isVi ? 'Giáo viên' : 'Teacher' },
        { value: 'syllabus', label: 'Syllabus' },
        { value: 'location', label: isVi ? 'Địa điểm / Phòng' : 'Location / Room' },
        { value: 'status', label: isVi ? 'Trạng thái' : 'Status' }
      ];
    }
    return [
      { value: 'name', label: isVi ? 'Tên học viên' : 'Student Name' },
      { value: 'contact', label: isVi ? 'Liên hệ' : 'Contact' },
      { value: 'class', label: isVi ? 'Lớp' : 'Class' },
      { value: 'entryLevel', label: 'Entry Level' },
      { value: 'targetLevel', label: 'Target Level' },
      { value: 'note', label: isVi ? 'Ghi chú' : 'Note' }
    ];
  }

  function matchSingleRule(item, rule, kind) {
    const needle = String(rule.value || '').trim().toLowerCase();
    if (!needle) return true;

    let haystack = '';
    if (kind === 'class') {
      if (rule.field === 'name') haystack = `${item.name || ''} ${item.code || ''}`;
      else if (rule.field === 'location') haystack = `${item.location || ''} ${item.room || ''}`;
      else if (rule.field === 'status') haystack = computeClassStatus(item);
      else haystack = String(item[rule.field] || '');
    } else {
      if (rule.field === 'class') {
        const classById = new Map(classes.map((c) => [c.id, c]));
        haystack = (item.classIds || [])
          .map((cid) => classById.get(cid))
          .filter(Boolean)
          .map((c) => `${c.name} ${c.code}`)
          .join(' ');
      } else {
        haystack = String(item[rule.field] || '');
      }
    }

    const hay = haystack.toLowerCase().trim();
    return rule.op === 'is' ? hay === needle : hay.includes(needle);
  }

  function applyFiltersAndSearch(items, kind) {
    const q = searchQuery.trim().toLowerCase();
    const activeRules = filterRules.filter((r) => String(r.value || '').trim().length > 0);
    const classById = kind === 'student' ? new Map(classes.map((c) => [c.id, c])) : null;

    return items.filter((item) => {
      if (q) {
        let blob = '';
        if (kind === 'class') {
          blob = [
            item.name,
            item.code,
            item.teacher,
            item.level,
            item.syllabus,
            item.location,
            item.room,
            item.note
          ]
            .join(' ')
            .toLowerCase();
        } else {
          const clsNames = (item.classIds || [])
            .map((cid) => classById.get(cid))
            .filter(Boolean)
            .map((c) => `${c.name} ${c.code}`)
            .join(' ');
          blob = [item.name, item.contact, item.entryLevel, item.targetLevel, item.note, clsNames]
            .join(' ')
            .toLowerCase();
        }
        if (!blob.includes(q)) return false;
      }

      if (activeRules.length === 0) return true;
      let acc = matchSingleRule(item, activeRules[0], kind);
      for (let i = 1; i < activeRules.length; i += 1) {
        const r = activeRules[i];
        const m = matchSingleRule(item, r, kind);
        acc = r.join === 'or' ? acc || m : acc && m;
      }
      return acc;
    });
  }

  function getStatusLabel(statusKey) {
    if (statusKey === 'upcoming') return t('clsStatusUpcoming');
    if (statusKey === 'completed') return t('clsStatusCompleted');
    if (statusKey === 'archived') return t('clsStatusArchived');
    return t('clsStatusActive');
  }

  function syncApolloContext() {
    const selCls = getSelectedClass();
    apolloCopilot?.setContext({
      kind: 'classes',
      label: selCls ? `${selCls.name} (${selCls.code})` : t('clsTitle'),
      getSnapshot: () => ({
        mode: 'classes',
        activeTab,
        selectedClass: selCls
          ? {
              id: selCls.id,
              name: selCls.name,
              code: selCls.code,
              status: computeClassStatus(selCls),
              level: selCls.level,
              syllabus: selCls.syllabus,
              teacher: selCls.teacher,
              location: selCls.location,
              room: selCls.room,
              startDate: formatDisplayDate(selCls.startDate),
              endDate: formatDisplayDate(selCls.endDate),
              schedule: formatTimeSlots(selCls.timeSlots, 'en'),
              note: selCls.note,
              enrolledStudents: students
                .filter((st) => Array.isArray(st.classIds) && st.classIds.includes(selCls.id))
                .map((st) => ({
                  id: st.id,
                  name: st.name,
                  age: st.age || '',
                  contact: st.contact || '',
                  entryLevel: st.entryLevel || '',
                  targetLevel: st.targetLevel || '',
                  note: st.note || ''
                }))
            }
          : null,
        totalClasses: classes.length,
        totalStudents: students.length
      }),
      onApplyAction: null
    });
  }

  function closeDrawer() {
    if (!activeDrawer) return;
    activeDrawer = null;
    drawerError = '';
    drawerBusy = false;
    clearDrawerSubPopups();
    renderDrawerOnly();
  }

  function openClassDrawer(cls = null) {
    filterOpen = false;
    clearDrawerSubPopups();
    activeDrawer = 'class'; // Closes student / enroll drawer automatically
    drawerError = '';
    drawerBusy = false;
    if (cls) {
      classDraft = {
        id: cls.id,
        name: cls.name || '',
        code: cls.code || '',
        teacher: cls.teacher || '',
        level: cls.level || '',
        syllabus: cls.syllabus || '',
        location: cls.location || '',
        room: cls.room || '',
        startDate: formatDisplayDate(cls.startDate || ''),
        endDate: formatDisplayDate(cls.endDate || ''),
        timeSlots:
          Array.isArray(cls.timeSlots) && cls.timeSlots.length > 0
            ? cls.timeSlots.map((s) => ({
                days: Array.isArray(s.days) && s.days.length > 0 ? [s.days[0]] : [],
                startTime: s.startTime || '',
                endTime: s.endTime || ''
              }))
            : [{ days: [], startTime: '', endTime: '' }],
        note: cls.note || '',
        archived: Boolean(cls.archived)
      };
    } else {
      classDraft = createDefaultClassDraft();
      classDraft.code = generateRandomShortCode();
    }
    render();
    rootEl.querySelector('#cls-form-name')?.focus();
  }

  function openStudentDrawer(student = null, preselectedClassIds = []) {
    filterOpen = false;
    clearDrawerSubPopups();
    activeDrawer = 'student'; // Closes class / enroll drawer automatically
    drawerError = '';
    drawerBusy = false;
    if (student) {
      studentDraft = {
        id: student.id,
        name: student.name || '',
        age: student.age === '' || student.age == null ? '' : String(student.age),
        contact: student.contact || '',
        classIds: Array.isArray(student.classIds) ? [...student.classIds] : [],
        entryLevel: student.entryLevel || '',
        targetLevel: student.targetLevel || '',
        note: student.note || ''
      };
    } else {
      studentDraft = createDefaultStudentDraft(preselectedClassIds);
    }
    render();
    rootEl.querySelector('#stu-form-name')?.focus();
  }

  function openEnrollDrawer() {
    filterOpen = false;
    activeDrawer = 'enroll';
    enrollQuery = '';
    drawerError = '';
    drawerBusy = false;
    render();
    rootEl.querySelector('#cls-enroll-search')?.focus();
  }

  function renderFilterPopoverHtml() {
    if (!filterOpen) return '';
    const fields = getFilterFieldOptions();
    const rows = filterRules.length > 0 ? filterRules : [];
    return `
      <div class="cls-filter-pop" id="cls-filter-pop" role="dialog" aria-label="${escapeHtml(t('clsFilter'))}">
        <div class="cls-filter-rows">
          ${rows
            .map((rule, idx) => {
              return `
                <div class="cls-filter-row" data-filter-row="${escapeHtml(rule.id)}">
                  ${
                    idx > 0
                      ? `<select class="cls-filter-sel cls-filter-join" data-flt-join="${escapeHtml(rule.id)}">
                          <option value="and" ${rule.join !== 'or' ? 'selected' : ''}>and</option>
                          <option value="or" ${rule.join === 'or' ? 'selected' : ''}>or</option>
                        </select>`
                      : ''
                  }
                  <select class="cls-filter-sel cls-filter-field" data-flt-field="${escapeHtml(rule.id)}">
                    ${fields
                      .map(
                        (f) =>
                          `<option value="${escapeHtml(f.value)}" ${rule.field === f.value ? 'selected' : ''}>${escapeHtml(f.label)}</option>`
                      )
                      .join('')}
                  </select>
                  <select class="cls-filter-sel cls-filter-op" data-flt-op="${escapeHtml(rule.id)}">
                    <option value="contains" ${rule.op !== 'is' ? 'selected' : ''}>${escapeHtml(t('clsOpContains'))}</option>
                    <option value="is" ${rule.op === 'is' ? 'selected' : ''}>${escapeHtml(t('clsOpIs'))}</option>
                  </select>
                  <input
                    type="text"
                    class="cls-filter-val"
                    data-flt-val="${escapeHtml(rule.id)}"
                    value="${escapeHtml(rule.value || '')}"
                    placeholder="..."
                  >
                  <button type="button" class="cls-icon-ghost" data-flt-del="${escapeHtml(rule.id)}" aria-label="${escapeHtml(t('delete'))}">
                    ${CLS_SVG.close}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="cls-filter-foot">
          <button type="button" class="cls-btn-outline cls-btn-sm" id="cls-add-filter-btn">
            ${CLS_SVG.plus}
            <span>${escapeHtml(t('clsAddFilter'))}</span>
          </button>
          ${
            filterRules.length > 0
              ? `<button type="button" class="cls-link-quiet" id="cls-clear-filters-btn">${escapeHtml(t('clsClearFilters'))}</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  function renderSuggestMenuHtml(fieldName, currentVal) {
    if (openSuggestField !== fieldName) return '';
    const saved = getSavedUniqueFieldValues(fieldName);
    if (saved.length === 0) return '';
    const q = String(currentVal || '').trim().toLowerCase();
    const matches = saved.filter((val) => !q || val.toLowerCase().includes(q)).slice(0, 8);
    if (matches.length === 0) return '';
    return `
      <div class="cls-suggest-menu" role="listbox">
        ${matches
          .map(
            (val) => `
              <button
                type="button"
                class="cls-suggest-opt"
                role="option"
                data-suggest-pick="${escapeHtml(fieldName)}"
                data-suggest-val="${escapeHtml(val)}"
              >${escapeHtml(val)}</button>
            `
          )
          .join('')}
      </div>
    `;
  }

  function renderMiniCalendarHtml(targetKey, currentDisplayVal) {
    if (openCalTarget !== targetKey) return '';
    const isVi = getLang() === 'vi';
    const months = isVi
      ? ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const weekHdrs = isVi ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

    const selectedIso = parseDisplayDateToIso(currentDisplayVal);
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const firstDay = new Date(calViewYear, calViewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push('<span class="cls-cal-gap"></span>');
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const displayStr = `${String(d).padStart(2, '0')}/${String(calViewMonth + 1).padStart(2, '0')}/${calViewYear}`;
      const clsNames = ['cls-cal-day'];
      if (iso === todayIso) clsNames.push('is-today');
      if (iso === selectedIso) clsNames.push('is-selected');
      cells.push(
        `<button type="button" class="${clsNames.join(' ')}" data-cal-pick="${escapeHtml(targetKey)}" data-cal-val="${displayStr}">${d}</button>`
      );
    }

    return `
      <div class="cls-cal-pop" data-cal-pop="${escapeHtml(targetKey)}">
        <div class="cls-cal-head">
          <button type="button" class="cls-icon-ghost" data-cal-nav="-1" aria-label="Prev month">${CLS_SVG.chevronLeft}</button>
          <span class="cls-cal-title">${escapeHtml(`${months[calViewMonth]} ${calViewYear}`)}</span>
          <button type="button" class="cls-icon-ghost" data-cal-nav="1" aria-label="Next month">${CLS_SVG.chevronRight}</button>
        </div>
        <div class="cls-cal-weekdays">
          ${weekHdrs.map((w) => `<span>${w}</span>`).join('')}
        </div>
        <div class="cls-cal-grid">
          ${cells.join('')}
        </div>
      </div>
    `;
  }

  function renderTimeMenuHtml(slotIdx, side, selectedVal) {
    const key = `${slotIdx}:${side}`;
    if (openTimeMenuKey !== key) return '';
    return `
      <div class="cls-time-menu" role="listbox" data-time-menu="${escapeHtml(key)}">
        ${TIME_OPTIONS_AMPM.map((optVal) => {
          const active = selectedVal === optVal;
          return `
            <button
              type="button"
              class="cls-time-opt ${active ? 'is-selected' : ''}"
              role="option"
              aria-selected="${active}"
              data-time-pick="${escapeHtml(key)}"
              data-time-val="${escapeHtml(optVal)}"
            >${escapeHtml(optVal)}</button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderClassDrawerBody() {
    const lang = getLang();
    const isEdit = Boolean(classDraft.id);
    const title = isEdit ? t('clsEditClassTitle') : t('clsCreateClassTitle');
    const slots = classDraft.timeSlots.length > 0 ? classDraft.timeSlots : [{ days: [], startTime: '', endTime: '' }];

    return `
      <div class="cls-drawer-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="cls-icon-ghost" data-drawer-close aria-label="${escapeHtml(t('close'))}">
          ${CLS_SVG.close}
        </button>
      </div>
      <form class="cls-drawer-form" id="cls-drawer-form" autocomplete="off">
        <div class="cls-form-group">
          <div class="cls-form-sec-title">${escapeHtml(t('clsSecIdentity'))}</div>
          <div class="cls-form-row-2">
            <label class="cls-field cls-field-grow">
              <span>${escapeHtml(t('clsFieldName'))} *</span>
              <input type="text" id="cls-form-name" name="name" required autocomplete="off" maxlength="120" value="${escapeHtml(classDraft.name)}" placeholder="VD: IELTS Foundation K12">
            </label>
            <div class="cls-field cls-field-code">
              <span>${escapeHtml(t('clsFieldCode'))}</span>
              <div class="cls-code-input-wrap">
                <input type="text" id="cls-form-code" name="code" autocomplete="off" maxlength="24" value="${escapeHtml(classDraft.code)}" placeholder="abcd">
                <button type="button" class="cls-icon-ghost cls-code-regen" id="cls-regen-code-btn" title="Auto generate 4-letter code" aria-label="Generate short code">${CLS_SVG.refresh}</button>
              </div>
            </div>
          </div>
          <div class="cls-form-row-2">
            <div class="cls-field cls-suggest-wrap">
              <label for="cls-form-level">${escapeHtml(t('clsFieldLevel'))}</label>
              <input type="text" id="cls-form-level" name="level" autocomplete="off" maxlength="80" value="${escapeHtml(classDraft.level)}" placeholder="Basic / Foundation...">
              <div id="cls-suggest-slot-level">${renderSuggestMenuHtml('level', classDraft.level)}</div>
            </div>
            <label class="cls-field">
              <span>${escapeHtml(t('clsFieldTeacher'))}</span>
              <input type="text" id="cls-form-teacher" name="teacher" autocomplete="off" maxlength="100" value="${escapeHtml(classDraft.teacher)}" placeholder="Thầy Trung / Ms. Lan">
            </label>
          </div>
          <div class="cls-field cls-suggest-wrap">
            <label for="cls-form-syllabus">${escapeHtml(t('clsFieldSyllabus'))}</label>
            <input type="text" id="cls-form-syllabus" name="syllabus" autocomplete="off" maxlength="160" value="${escapeHtml(classDraft.syllabus)}" placeholder="IELTS Foundation 32 buổi">
            <div id="cls-suggest-slot-syllabus">${renderSuggestMenuHtml('syllabus', classDraft.syllabus)}</div>
          </div>
        </div>

        <div class="cls-form-group">
          <div class="cls-form-sec-title">${escapeHtml(t('clsSecSchedule'))}</div>
          <div class="cls-form-row-2">
            <div class="cls-field cls-date-wrap">
              <label for="cls-form-start">${escapeHtml(t('clsFieldStartDate'))}</label>
              <div class="cls-date-input-box">
                <input type="text" id="cls-form-start" name="startDate" autocomplete="off" maxlength="10" value="${escapeHtml(classDraft.startDate)}" placeholder="dd/mm/yyyy">
                <button type="button" class="cls-date-cal-btn" data-open-cal="start" aria-label="Calendar">${CLS_SVG.calendar}</button>
              </div>
              ${renderMiniCalendarHtml('start', classDraft.startDate)}
            </div>
            <div class="cls-field cls-date-wrap">
              <label for="cls-form-end">${escapeHtml(t('clsFieldEndDate'))}</label>
              <div class="cls-date-input-box">
                <input type="text" id="cls-form-end" name="endDate" autocomplete="off" maxlength="10" value="${escapeHtml(classDraft.endDate)}" placeholder="dd/mm/yyyy">
                <button type="button" class="cls-date-cal-btn" data-open-cal="end" aria-label="Calendar">${CLS_SVG.calendar}</button>
              </div>
              ${renderMiniCalendarHtml('end', classDraft.endDate)}
            </div>
          </div>

          <div class="cls-field">
            <span>${escapeHtml(t('clsFieldTimeSlots'))}</span>
            <div class="cls-slots-list" id="cls-slots-list">
              ${slots
                .map((slot, idx) => {
                  const selectedDay = Array.isArray(slot.days) && slot.days.length > 0 ? slot.days[0] : '';
                  return `
                    <div class="cls-slot-card" data-slot-idx="${idx}">
                      <div class="cls-day-chips">
                        ${DAY_OPTIONS.map((d) => {
                          const on = selectedDay === d.id;
                          return `<button type="button" class="cls-day-chip ${on ? 'is-on' : ''}" data-slot-day="${idx}:${d.id}" aria-pressed="${on}">${escapeHtml(lang === 'vi' ? d.vi : d.en)}</button>`;
                        }).join('')}
                      </div>
                      <div class="cls-slot-times">
                        <div class="cls-time-dd-wrap">
                          <button type="button" class="cls-time-dd-btn ${!slot.startTime ? 'is-empty' : ''}" data-time-trigger="${idx}:start" aria-expanded="${openTimeMenuKey === `${idx}:start`}">
                            <span>${escapeHtml(slot.startTime || 'Start')}</span>
                            <span class="cls-time-chev">${CLS_SVG.chevronDown}</span>
                          </button>
                          ${renderTimeMenuHtml(idx, 'start', slot.startTime)}
                        </div>
                        <span class="cls-time-sep">-</span>
                        <div class="cls-time-dd-wrap">
                          <button type="button" class="cls-time-dd-btn ${!slot.endTime ? 'is-empty' : ''}" data-time-trigger="${idx}:end" aria-expanded="${openTimeMenuKey === `${idx}:end`}">
                            <span>${escapeHtml(slot.endTime || 'End')}</span>
                            <span class="cls-time-chev">${CLS_SVG.chevronDown}</span>
                          </button>
                          ${renderTimeMenuHtml(idx, 'end', slot.endTime)}
                        </div>
                        ${
                          slots.length > 1
                            ? `<button type="button" class="cls-icon-ghost" data-slot-del="${idx}" aria-label="${escapeHtml(t('delete'))}">${CLS_SVG.trash}</button>`
                            : ''
                        }
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
            <button type="button" class="cls-btn-outline cls-btn-sm cls-add-slot-btn" id="cls-add-slot-btn">
              ${CLS_SVG.plus}
              <span>${escapeHtml(t('clsAddSlot'))}</span>
            </button>
          </div>

          <div class="cls-form-row-2">
            <label class="cls-field">
              <span>${escapeHtml(t('clsFieldLocation'))}</span>
              <input type="text" id="cls-form-location" name="location" autocomplete="off" maxlength="120" value="${escapeHtml(classDraft.location)}" placeholder="Cơ sở Q1 / Online">
            </label>
            <label class="cls-field">
              <span>${escapeHtml(t('clsFieldRoom'))}</span>
              <input type="text" id="cls-form-room" name="room" autocomplete="off" maxlength="80" value="${escapeHtml(classDraft.room)}" placeholder="P.204 / Zoom">
            </label>
          </div>
        </div>

        <div class="cls-form-group">
          <div class="cls-form-sec-title">${escapeHtml(t('clsSecNotes'))}</div>
          <label class="cls-field">
            <textarea id="cls-form-note" name="note" rows="3" maxlength="1500" placeholder="Mục tiêu lớp, nhắc việc giáo viên...">${escapeHtml(classDraft.note)}</textarea>
          </label>
          ${
            isEdit
              ? `<label class="cls-check-line">
                  <input type="checkbox" id="cls-form-archived" ${classDraft.archived ? 'checked' : ''}>
                  <span>${escapeHtml(t('clsFieldArchived'))}</span>
                </label>`
              : ''
          }
        </div>

        ${drawerError ? `<div class="cls-form-error">${escapeHtml(drawerError)}</div>` : ''}

        <div class="cls-drawer-foot">
          <button type="button" class="cls-btn-outline" data-drawer-close>${escapeHtml(t('cancel'))}</button>
          <button type="submit" class="cls-btn-primary" ${drawerBusy ? 'disabled' : ''}>${escapeHtml(t('save'))}</button>
        </div>
      </form>
    `;
  }

  function renderStudentDrawerBody() {
    const isEdit = Boolean(studentDraft.id);
    const title = isEdit ? t('clsEditStudentTitle') : t('clsCreateStudentTitle');
    const selectedSet = new Set(studentDraft.classIds || []);

    return `
      <div class="cls-drawer-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="cls-icon-ghost" data-drawer-close aria-label="${escapeHtml(t('close'))}">
          ${CLS_SVG.close}
        </button>
      </div>
      <form class="cls-drawer-form" id="stu-drawer-form" autocomplete="off">
        <div class="cls-form-group">
          <div class="cls-form-sec-title">${escapeHtml(t('clsSecStudentProfile'))}</div>
          <div class="cls-form-row-2">
            <label class="cls-field cls-field-grow">
              <span>${escapeHtml(t('clsStudentName'))} *</span>
              <input type="text" id="stu-form-name" name="name" required autocomplete="off" maxlength="120" value="${escapeHtml(studentDraft.name)}" placeholder="VD: Nguyễn Minh Anh">
            </label>
            <label class="cls-field cls-field-age">
              <span>${escapeHtml(t('clsStudentAge'))}</span>
              <input type="number" id="stu-form-age" name="age" autocomplete="off" min="3" max="99" value="${escapeHtml(studentDraft.age)}" placeholder="19">
            </label>
          </div>
          <label class="cls-field">
            <span>${escapeHtml(t('clsStudentContact'))}</span>
            <input type="text" id="stu-form-contact" name="contact" autocomplete="off" maxlength="160" value="${escapeHtml(studentDraft.contact)}" placeholder="0909... hoặc email@...">
          </label>
          <div class="cls-field">
            <span>${escapeHtml(t('clsStudentClasses'))}</span>
            <div class="cls-class-pick-grid">
              ${
                classes.length > 0
                  ? classes
                      .map((c) => {
                        const active = selectedSet.has(c.id);
                        return `
                          <button type="button" class="cls-class-chip ${active ? 'is-on' : ''}" data-stu-class-toggle="${escapeHtml(c.id)}" aria-pressed="${active}">
                            <span class="cls-code-tag">@${escapeHtml(c.code || 'CLS')}</span>
                            <span class="cls-chip-name">${escapeHtml(c.name)}</span>
                          </button>
                        `;
                      })
                      .join('')
                  : `<span class="cls-muted-note">${escapeHtml(t('clsEmptyClasses'))}</span>`
              }
            </div>
          </div>
        </div>

        <div class="cls-form-group">
          <div class="cls-form-sec-title">${escapeHtml(t('clsSecStudentProgress'))}</div>
          <div class="cls-form-row-2">
            <label class="cls-field">
              <span>${escapeHtml(t('clsStudentEntry'))}</span>
              <input type="text" id="stu-form-entry" name="entryLevel" maxlength="60" value="${escapeHtml(studentDraft.entryLevel)}" placeholder="4.5 / A2">
            </label>
            <label class="cls-field">
              <span>${escapeHtml(t('clsStudentTarget'))}</span>
              <input type="text" id="stu-form-target" name="targetLevel" maxlength="60" value="${escapeHtml(studentDraft.targetLevel)}" placeholder="6.5 / B2">
            </label>
          </div>
          <label class="cls-field">
            <span>${escapeHtml(t('clsFieldNote'))}</span>
            <textarea id="stu-form-note" name="note" rows="3" maxlength="1500" placeholder="Điểm mạnh/yếu, mục tiêu thi, lưu ý riêng...">${escapeHtml(studentDraft.note)}</textarea>
          </label>
        </div>

        ${drawerError ? `<div class="cls-form-error">${escapeHtml(drawerError)}</div>` : ''}

        <div class="cls-drawer-foot">
          <button type="button" class="cls-btn-outline" data-drawer-close>${escapeHtml(t('cancel'))}</button>
          ${
            !isEdit
              ? `<button type="button" class="cls-btn-outline" id="stu-save-next-btn" ${drawerBusy ? 'disabled' : ''}>${escapeHtml(t('clsSaveAndNext'))}</button>`
              : ''
          }
          <button type="submit" class="cls-btn-primary" ${drawerBusy ? 'disabled' : ''}>${escapeHtml(t('save'))}</button>
        </div>
      </form>
    `;
  }

  function renderEnrollDrawerBody() {
    const selCls = getSelectedClass();
    if (!selCls) return '';
    const q = enrollQuery.trim().toLowerCase();
    const candidates = students.filter((st) => {
      const inCls = Array.isArray(st.classIds) && st.classIds.includes(selCls.id);
      if (inCls) return false;
      if (!q) return true;
      return `${st.name} ${st.contact} ${st.entryLevel} ${st.targetLevel}`.toLowerCase().includes(q);
    });

    return `
      <div class="cls-drawer-head">
        <h3>${escapeHtml(t('clsEnrollTitle'))}</h3>
        <button type="button" class="cls-icon-ghost" data-drawer-close aria-label="${escapeHtml(t('close'))}">
          ${CLS_SVG.close}
        </button>
      </div>
      <div class="cls-drawer-form">
        <div class="cls-search-box cls-search-full">
          <span class="cls-search-ico">${CLS_SVG.search}</span>
          <input type="search" id="cls-enroll-search" value="${escapeHtml(enrollQuery)}" placeholder="${escapeHtml(t('clsEnrollSearchPh'))}" autocomplete="off">
        </div>
        <div class="cls-enroll-list">
          ${
            candidates.length > 0
              ? candidates
                  .map(
                    (st) => `
                    <div class="cls-enroll-row">
                      <div class="cls-enroll-info">
                        <strong>${escapeHtml(st.name)}</strong>
                        <span>${escapeHtml([st.contact, st.entryLevel && st.targetLevel ? `${st.entryLevel} -> ${st.targetLevel}` : st.entryLevel || st.targetLevel].filter(Boolean).join(' · ') || '-')}</span>
                      </div>
                      <button type="button" class="cls-btn-outline cls-btn-sm" data-enroll-stu="${escapeHtml(st.id)}" ${drawerBusy ? 'disabled' : ''}>
                        ${CLS_SVG.plus}
                        <span>${escapeHtml(t('clsEnrollBtn'))}</span>
                      </button>
                    </div>
                  `
                  )
                  .join('')
              : `<div class="cls-empty-inline">${escapeHtml(t('clsNoEnrollCandidates'))}</div>`
          }
        </div>
        ${drawerError ? `<div class="cls-form-error">${escapeHtml(drawerError)}</div>` : ''}
      </div>
    `;
  }

  function renderDrawerOnly() {
    const backdrop = rootEl.querySelector('#cls-drawer-backdrop');
    const panel = rootEl.querySelector('#cls-drawer-panel');
    if (!backdrop || !panel) return;
    if (!activeDrawer) {
      backdrop.hidden = true;
      panel.innerHTML = '';
      return;
    }
    backdrop.hidden = false;
    if (activeDrawer === 'class') panel.innerHTML = renderClassDrawerBody();
    else if (activeDrawer === 'student') panel.innerHTML = renderStudentDrawerBody();
    else if (activeDrawer === 'enroll') panel.innerHTML = renderEnrollDrawerBody();
    bindDrawerEvents();
  }

  function renderStudentsTableHtml(list, { insideClassId = '' } = {}) {
    const classById = new Map(classes.map((c) => [c.id, c]));
    if (list.length === 0) {
      const hasCriteria = searchQuery.trim() || filterRules.some((r) => String(r.value || '').trim());
      const emptyMsg = hasCriteria
        ? t('clsNoMatches')
        : insideClassId
          ? t('clsEmptyClassStudents')
          : t('clsEmptyStudents');
      return `<div class="cls-empty-state">${escapeHtml(emptyMsg)}</div>`;
    }

    return `
      <div class="cls-table-wrap">
        <table class="cls-table">
          <thead>
            <tr>
              <th>${escapeHtml(t('clsColStudent'))}</th>
              <th>${escapeHtml(t('clsColContact'))}</th>
              <th>${escapeHtml(t('clsColClasses'))}</th>
              <th>${escapeHtml(t('clsColLevels'))}</th>
              <th>${escapeHtml(t('clsFieldNote'))}</th>
              <th class="cls-col-actions"></th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((st) => {
                const enrolledClasses = (st.classIds || []).map((cid) => classById.get(cid)).filter(Boolean);
                const levelStr =
                  st.entryLevel && st.targetLevel
                    ? `${st.entryLevel} -> ${st.targetLevel}`
                    : st.entryLevel || st.targetLevel || '-';
                return `
                  <tr class="cls-row" data-stu-row="${escapeHtml(st.id)}">
                    <td>
                      <div class="cls-cell-main">
                        <span class="cls-row-title">${escapeHtml(st.name)}</span>
                        ${st.age ? `<span class="cls-age-pill">${escapeHtml(String(st.age))}</span>` : ''}
                      </div>
                    </td>
                    <td class="cls-cell-muted">${escapeHtml(st.contact || '-')}</td>
                    <td>
                      <div class="cls-tag-list">
                        ${
                          enrolledClasses.length > 0
                            ? enrolledClasses
                                .map(
                                  (c) =>
                                    `<button type="button" class="cls-code-pill" data-jump-class="${escapeHtml(c.id)}" title="${escapeHtml(c.name)}">@${escapeHtml(c.code || c.name)}</button>`
                                )
                                .join('')
                            : '<span class="cls-cell-muted">-</span>'
                        }
                      </div>
                    </td>
                    <td>
                      ${levelStr === '-' ? '<span class="cls-cell-muted">-</span>' : `<span class="cls-level-pill">${escapeHtml(levelStr)}</span>`}
                    </td>
                    <td class="cls-cell-note" title="${escapeHtml(st.note || '')}">${escapeHtml(st.note || '-')}</td>
                    <td class="cls-col-actions">
                      <div class="cls-row-actions">
                        <button type="button" class="cls-icon-ghost" data-edit-stu="${escapeHtml(st.id)}" title="${escapeHtml(t('clsEditStudent'))}" aria-label="${escapeHtml(t('clsEditStudent'))}">
                          ${CLS_SVG.edit}
                        </button>
                        ${
                          insideClassId
                            ? `<button type="button" class="cls-icon-ghost" data-remove-stu-from="${escapeHtml(st.id)}" title="${escapeHtml(t('clsRemoveFromClass'))}" aria-label="${escapeHtml(t('clsRemoveFromClass'))}">
                                ${CLS_SVG.unlink}
                              </button>`
                            : `<button type="button" class="cls-icon-ghost is-danger" data-del-stu="${escapeHtml(st.id)}" title="${escapeHtml(t('delete'))}" aria-label="${escapeHtml(t('delete'))}">
                                ${CLS_SVG.trash}
                              </button>`
                        }
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function formatSlotPills(timeSlots, lang = 'vi') {
    if (!Array.isArray(timeSlots) || timeSlots.length === 0) return [];
    return timeSlots
      .map((slot) => formatTimeSlots([slot], lang))
      .filter(Boolean);
  }

  function renderClassesTableHtml(list) {
    const lang = getLang();
    if (list.length === 0) {
      const hasCriteria = searchQuery.trim() || filterRules.some((r) => String(r.value || '').trim());
      const emptyMsg = hasCriteria ? t('clsNoMatches') : t('clsEmptyClasses');
      return `<div class="cls-empty-state">${escapeHtml(emptyMsg)}</div>`;
    }

    const countByClass = new Map();
    for (const st of students) {
      for (const cid of st.classIds || []) {
        countByClass.set(cid, (countByClass.get(cid) || 0) + 1);
      }
    }

    return `
      <div class="cls-table-wrap">
        <table class="cls-table cls-table-classes">
          <thead>
            <tr>
              <th>${escapeHtml(t('clsColClass'))}</th>
              <th>${escapeHtml(t('clsColCurriculum'))}</th>
              <th>${escapeHtml(t('clsColSchedule'))}</th>
              <th>${escapeHtml(t('clsColPlace'))}</th>
              <th class="cls-col-teacher">${escapeHtml(t('clsColTeacher'))}</th>
              <th class="cls-col-center cls-col-students">${escapeHtml(t('clsColStudents'))}</th>
              <th class="cls-col-center cls-col-status">${escapeHtml(t('clsColStatus'))}</th>
              <th class="cls-col-actions"></th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((cls) => {
                const status = computeClassStatus(cls);
                const slotPills = formatSlotPills(cls.timeSlots, lang);
                const sDate = formatDisplayDate(cls.startDate);
                const eDate = formatDisplayDate(cls.endDate);
                const dates = sDate || eDate ? `${sDate || '?'} -> ${eDate || '?'}` : '';
                const stuCount = countByClass.get(cls.id) || 0;
                return `
                  <tr class="cls-row is-clickable" data-open-class="${escapeHtml(cls.id)}">
                    <td>
                      <div class="cls-cell-stack">
                        <div class="cls-cell-main">
                          <span class="cls-row-title">${escapeHtml(cls.name)}</span>
                          <span class="cls-code-tag">@${escapeHtml(cls.code || 'CLS')}</span>
                        </div>
                        ${cls.note ? `<span class="cls-cell-sub">${escapeHtml(cls.note)}</span>` : ''}
                      </div>
                    </td>
                    <td>
                      <div class="cls-cell-stack">
                        <span>${escapeHtml(cls.level || '-')}</span>
                        ${cls.syllabus ? `<span class="cls-cell-sub">${escapeHtml(cls.syllabus)}</span>` : ''}
                      </div>
                    </td>
                    <td>
                      <div class="cls-cell-stack">
                        ${
                          slotPills.length > 0
                            ? `<div class="cls-sched-list">${slotPills
                                .map((txt) => `<span class="cls-sched-pill">${escapeHtml(txt)}</span>`)
                                .join('')}</div>`
                            : '<span class="cls-cell-muted">-</span>'
                        }
                        ${dates ? `<span class="cls-cell-sub">${escapeHtml(dates)}</span>` : ''}
                      </div>
                    </td>
                    <td>
                      <div class="cls-cell-stack">
                        ${
                          cls.location || cls.room
                            ? `${cls.location ? `<span class="cls-place-main">${escapeHtml(cls.location)}</span>` : ''}
                               ${cls.room ? `<span class="cls-cell-sub">${escapeHtml(cls.room)}</span>` : ''}`
                            : '<span class="cls-cell-muted">-</span>'
                        }
                      </div>
                    </td>
                    <td class="cls-cell-muted cls-col-teacher">${escapeHtml(cls.teacher || '-')}</td>
                    <td class="cls-col-center cls-col-students">
                      <span class="cls-count-pill">${stuCount}</span>
                    </td>
                    <td class="cls-col-center cls-col-status">
                      <span class="cls-status-pill is-${status}">${escapeHtml(getStatusLabel(status))}</span>
                    </td>
                    <td class="cls-col-actions" data-no-row-nav>
                      <div class="cls-row-actions">
                        <button type="button" class="cls-icon-ghost" data-edit-class="${escapeHtml(cls.id)}" title="${escapeHtml(t('clsEditClass'))}" aria-label="${escapeHtml(t('clsEditClass'))}">
                          ${CLS_SVG.edit}
                        </button>
                        <button type="button" class="cls-icon-ghost is-danger" data-del-class="${escapeHtml(cls.id)}" title="${escapeHtml(t('delete'))}" aria-label="${escapeHtml(t('delete'))}">
                          ${CLS_SVG.trash}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderMainTableArea() {
    if (loading) {
      return `<div class="cls-empty-state">Loading...</div>`;
    }
    if (loadError) {
      return `<div class="cls-empty-state is-err">${escapeHtml(loadError)}</div>`;
    }

    const selCls = getSelectedClass();
    if (selCls && activeTab === 'classes') {
      const classStudents = students.filter((st) => Array.isArray(st.classIds) && st.classIds.includes(selCls.id));
      const filtered = applyFiltersAndSearch(classStudents, 'student');
      return renderStudentsTableHtml(filtered, { insideClassId: selCls.id });
    }

    if (activeTab === 'students') {
      const filtered = applyFiltersAndSearch(students, 'student');
      return renderStudentsTableHtml(filtered);
    }

    const filtered = applyFiltersAndSearch(classes, 'class');
    return renderClassesTableHtml(filtered);
  }

  function renderClassDetailCardHtml(cls) {
    if (!cls) return '';
    const lang = getLang();
    const status = computeClassStatus(cls);
    const slotPills = formatSlotPills(cls.timeSlots, lang);
    const sDate = formatDisplayDate(cls.startDate);
    const eDate = formatDisplayDate(cls.endDate);
    const dates = sDate || eDate ? `${sDate || '?'} -> ${eDate || '?'}` : '-';
    const stuCount = students.filter((s) => (s.classIds || []).includes(cls.id)).length;

    return `
      <section class="cls-detail-card">
        <div class="cls-detail-top">
          <div class="cls-detail-title-row">
            <h2 class="cls-detail-name">${escapeHtml(cls.name)}</h2>
            <span class="cls-code-tag">@${escapeHtml(cls.code || 'CLS')}</span>
            <span class="cls-status-pill is-${status}">${escapeHtml(getStatusLabel(status))}</span>
            <span class="cls-detail-stu-count">${CLS_SVG.users} <span>${stuCount}</span></span>
          </div>
          <div class="cls-detail-actions">
            <button type="button" class="cls-btn-outline" id="cls-detail-edit-btn">
              ${CLS_SVG.edit}
              <span>${escapeHtml(t('clsEditClass'))}</span>
            </button>
            <button type="button" class="cls-btn-outline" id="cls-detail-enroll-btn">
              ${CLS_SVG.users}
              <span>${escapeHtml(t('clsEnrollExisting'))}</span>
            </button>
          </div>
        </div>
        <div class="cls-meta-grid">
          <div class="cls-meta-item">
            <span class="cls-meta-ico">${CLS_SVG.user}</span>
            <div>
              <div class="cls-meta-lbl">${escapeHtml(t('clsFieldTeacher'))}</div>
              <div class="cls-meta-val">${escapeHtml(cls.teacher || '-')}</div>
            </div>
          </div>
          <div class="cls-meta-item">
            <span class="cls-meta-ico">${CLS_SVG.book}</span>
            <div>
              <div class="cls-meta-lbl">${escapeHtml(t('clsColCurriculum'))}</div>
              <div class="cls-meta-val">${escapeHtml([cls.level, cls.syllabus].filter(Boolean).join(' · ') || '-')}</div>
            </div>
          </div>
          <div class="cls-meta-item">
            <span class="cls-meta-ico">${CLS_SVG.clock}</span>
            <div>
              <div class="cls-meta-lbl">${escapeHtml(t('clsColSchedule'))}</div>
              <div class="cls-meta-val">
                ${
                  slotPills.length > 0
                    ? `<div class="cls-sched-list">${slotPills
                        .map((txt) => `<span class="cls-sched-pill">${escapeHtml(txt)}</span>`)
                        .join('')}</div>`
                    : '-'
                }
              </div>
            </div>
          </div>
          <div class="cls-meta-item">
            <span class="cls-meta-ico">${CLS_SVG.mapPin}</span>
            <div>
              <div class="cls-meta-lbl">${escapeHtml(t('clsColPlace'))}</div>
              <div class="cls-meta-val">
                ${
                  cls.location || cls.room
                    ? `<div class="cls-cell-stack">
                        ${cls.location ? `<span>${escapeHtml(cls.location)}</span>` : ''}
                        ${cls.room ? `<span class="cls-cell-sub">${escapeHtml(cls.room)}</span>` : ''}
                      </div>`
                    : '-'
                }
              </div>
            </div>
          </div>
          <div class="cls-meta-item">
            <span class="cls-meta-ico">${CLS_SVG.calendar}</span>
            <div>
              <div class="cls-meta-lbl">${escapeHtml(`${t('clsFieldStartDate')} - ${t('clsFieldEndDate')}`)}</div>
              <div class="cls-meta-val">${escapeHtml(dates)}</div>
            </div>
          </div>
        </div>
        ${cls.note ? `<div class="cls-detail-note"><strong>${escapeHtml(t('clsFieldNote'))}:</strong> ${escapeHtml(cls.note)}</div>` : ''}
      </section>
    `;
  }

  function render() {
    if (unmounted) return;
    const selCls = getSelectedClass();
    const activeFilterCount = filterRules.filter((r) => String(r.value || '').trim().length > 0).length;
    const isStudentView = Boolean(selCls && activeTab === 'classes') || activeTab === 'students';
    const primaryBtnLabel = isStudentView ? t('clsAddStudent') : t('clsNewClass');
    const searchPh = isStudentView ? t('clsSearchStudentsPh') : t('clsSearchClassesPh');

    rootEl.innerHTML = `
      <div class="cls-shell">
        <header class="cls-topbar">
          <div class="cls-topbar-left">
            <button type="button" class="cls-btn-outline cls-btn-sm" id="cls-back-lib-btn">
              ${CLS_SVG.back}
              <span>${escapeHtml(t('clsBackToLibrary'))}</span>
            </button>
            <div class="cls-brand-title">
              <h1>${escapeHtml(t('clsTitle'))}</h1>
              <span class="cls-summary-pill">${escapeHtml(t('clsCountSummary', { classes: classes.length, students: students.length }))}</span>
            </div>
          </div>
          <div class="cls-topbar-right">
            <div class="theme-swatch-row note-r-swatches" role="group" aria-label="Theme">
              ${THEMES.map(
                (th) => `
                  <button
                    type="button"
                    class="theme-swatch-btn ${activeTheme === th.id ? 'is-active' : ''}"
                    data-cls-theme="${escapeHtml(th.id)}"
                    style="--sw-accent:${th.accent};--sw-paper:${th.paper};"
                    title="${escapeHtml(th.label)}"
                    aria-label="${escapeHtml(th.label)}"
                  ></button>
                `
              ).join('')}
            </div>
            <button
              type="button"
              class="note-top-ico note-top-grid ${gridOn ? 'is-active' : ''}"
              id="cls-grid-btn"
              title="${escapeHtml(t('gridBgTitle'))}"
              aria-label="${escapeHtml(t('gridBgTitle'))}"
            >G</button>
            ${renderLangToggleButton({ id: 'cls-lang-btn' })}
            <button
              type="button"
              class="note-top-apollo apollo-trigger-btn"
              id="cls-apollo-btn"
              title="${escapeHtml(t('apolloTitle'))}"
              aria-label="${escapeHtml(t('apolloFull'))}"
              aria-expanded="${apolloCopilot?.isOpen?.() ? 'true' : 'false'}"
            >
              ${CLS_SVG.apollo}
              <span class="apollo-lbl-full">${escapeHtml(t('apolloFull'))}</span>
              <span class="apollo-lbl-mid">${escapeHtml(t('apolloShort'))}</span>
            </button>
          </div>
        </header>

        <main class="cls-workspace">
          <div class="cls-tabs-row">
            <div class="cls-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                class="cls-tab ${activeTab === 'classes' ? 'is-active' : ''}"
                data-cls-tab="classes"
                aria-selected="${activeTab === 'classes'}"
              >
                <span>${escapeHtml(t('clsTabClasses'))}</span>
                <span class="cls-tab-count">${classes.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                class="cls-tab ${activeTab === 'students' ? 'is-active' : ''}"
                data-cls-tab="students"
                aria-selected="${activeTab === 'students'}"
              >
                <span>${escapeHtml(t('clsTabStudents'))}</span>
                <span class="cls-tab-count">${students.length}</span>
              </button>
            </div>
            ${
              selCls && activeTab === 'classes'
                ? `<nav class="cls-crumb" aria-label="Breadcrumb">
                    <button type="button" class="cls-crumb-link" id="cls-crumb-all">${escapeHtml(t('clsAllClasses'))}</button>
                    <span class="cls-crumb-sep">${CLS_SVG.chevronRight}</span>
                    <span class="cls-crumb-cur">${escapeHtml(selCls.name)}</span>
                  </nav>`
                : ''
            }
          </div>

          ${selCls && activeTab === 'classes' ? renderClassDetailCardHtml(selCls) : ''}

          <div class="cls-toolbar">
            <div class="cls-search-box">
              <span class="cls-search-ico">${CLS_SVG.search}</span>
              <input type="search" id="cls-search-input" value="${escapeHtml(searchQuery)}" placeholder="${escapeHtml(searchPh)}" autocomplete="off">
            </div>

            <div class="cls-toolbar-right">
              <div class="cls-filter-anchor">
                <button type="button" class="cls-btn-outline ${activeFilterCount > 0 || filterOpen ? 'is-active' : ''}" id="cls-filter-btn">
                  ${CLS_SVG.filter}
                  <span>${escapeHtml(activeFilterCount > 0 ? `${t('clsFilter')} (${activeFilterCount})` : t('clsFilter'))}</span>
                </button>
                ${renderFilterPopoverHtml()}
              </div>
              <span class="cls-tool-divider" aria-hidden="true"></span>
              ${
                selCls && activeTab === 'classes'
                  ? `<button type="button" class="cls-btn-outline" id="cls-tb-edit-btn">
                      ${CLS_SVG.edit}
                      <span>${escapeHtml(t('edit'))}</span>
                    </button>`
                  : ''
              }
              <button type="button" class="cls-btn-primary" id="cls-primary-add-btn">
                ${CLS_SVG.plus}
                <span>${escapeHtml(primaryBtnLabel)}</span>
              </button>
            </div>
          </div>

          <div id="cls-table-container">
            ${renderMainTableArea()}
          </div>
        </main>

        <div class="cls-drawer-backdrop" id="cls-drawer-backdrop" ${activeDrawer ? '' : 'hidden'}>
          <aside class="cls-drawer-panel" id="cls-drawer-panel" role="dialog" aria-modal="true"></aside>
        </div>
      </div>
    `;

    syncApolloContext();
    bindWorkspaceEvents();
    if (activeDrawer) {
      const panel = rootEl.querySelector('#cls-drawer-panel');
      if (panel) {
        if (activeDrawer === 'class') panel.innerHTML = renderClassDrawerBody();
        else if (activeDrawer === 'student') panel.innerHTML = renderStudentDrawerBody();
        else if (activeDrawer === 'enroll') panel.innerHTML = renderEnrollDrawerBody();
        bindDrawerEvents();
      }
    }
  }

  function refreshTableOnly() {
    const container = rootEl.querySelector('#cls-table-container');
    if (container) {
      container.innerHTML = renderMainTableArea();
      bindTableEvents();
    }
    const filterBtn = rootEl.querySelector('#cls-filter-btn');
    if (filterBtn) {
      const activeFilterCount = filterRules.filter((r) => String(r.value || '').trim().length > 0).length;
      filterBtn.classList.toggle('is-active', activeFilterCount > 0 || filterOpen);
      const span = filterBtn.querySelector('span');
      if (span) span.textContent = activeFilterCount > 0 ? `${t('clsFilter')} (${activeFilterCount})` : t('clsFilter');
    }
  }

  function bindTableEvents() {
    rootEl.querySelectorAll('[data-open-class]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-no-row-nav]')) return;
        selectedClassId = row.dataset.openClass || '';
        filterRules = [];
        searchQuery = '';
        closeDrawer();
        onSelectClassUrl?.(selectedClassId);
        render();
      });
    });

    rootEl.querySelectorAll('[data-edit-class]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cls = classes.find((c) => c.id === btn.dataset.editClass);
        if (cls) openClassDrawer(cls);
      });
    });

    rootEl.querySelectorAll('[data-del-class]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const cls = classes.find((c) => c.id === btn.dataset.delClass);
        if (!cls) return;
        if (!window.confirm(t('clsConfirmDeleteClass', { name: cls.name }))) return;
        try {
          const res = await deleteClassItem(cls.id);
          classes = res.classes;
          students = res.students;
          if (selectedClassId === cls.id) {
            selectedClassId = '';
            onSelectClassUrl?.('');
          }
          render();
        } catch (err) {
          window.alert(err?.message || 'Error');
        }
      });
    });

    rootEl.querySelectorAll('[data-jump-class]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedClassId = btn.dataset.jumpClass || '';
        activeTab = 'classes';
        filterRules = [];
        searchQuery = '';
        onSelectClassUrl?.(selectedClassId);
        render();
      });
    });

    rootEl.querySelectorAll('[data-edit-stu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = students.find((s) => s.id === btn.dataset.editStu);
        if (st) openStudentDrawer(st);
      });
    });

    rootEl.querySelectorAll('[data-del-stu]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const st = students.find((s) => s.id === btn.dataset.delStu);
        if (!st) return;
        if (!window.confirm(t('clsConfirmDeleteStudent', { name: st.name }))) return;
        try {
          const res = await deleteStudentItem(st.id);
          classes = res.classes;
          students = res.students;
          render();
        } catch (err) {
          window.alert(err?.message || 'Error');
        }
      });
    });

    rootEl.querySelectorAll('[data-remove-stu-from]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const st = students.find((s) => s.id === btn.dataset.removeStuFrom);
        const selCls = getSelectedClass();
        if (!st || !selCls) return;
        try {
          const res = await saveStudentItem({
            ...st,
            classIds: (st.classIds || []).filter((cid) => cid !== selCls.id)
          });
          classes = res.classes;
          students = res.students;
          render();
        } catch (err) {
          window.alert(err?.message || 'Error');
        }
      });
    });
  }

  function bindFilterEvents() {
    rootEl.querySelector('#cls-filter-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      filterOpen = !filterOpen;
      if (filterOpen && filterRules.length === 0) {
        const defaultField = getFilterFieldOptions()[0]?.value || 'name';
        filterRules = [{ id: makeRuleId(), join: 'and', field: defaultField, op: 'contains', value: '' }];
      }
      render();
      rootEl.querySelector('.cls-filter-val')?.focus();
    });

    rootEl.querySelector('#cls-filter-pop')?.addEventListener('click', (e) => e.stopPropagation());

    rootEl.querySelector('#cls-add-filter-btn')?.addEventListener('click', () => {
      const defaultField = getFilterFieldOptions()[0]?.value || 'name';
      filterRules.push({ id: makeRuleId(), join: 'and', field: defaultField, op: 'contains', value: '' });
      render();
      const vals = rootEl.querySelectorAll('.cls-filter-val');
      vals[vals.length - 1]?.focus();
    });

    rootEl.querySelector('#cls-clear-filters-btn')?.addEventListener('click', () => {
      filterRules = [];
      filterOpen = false;
      render();
    });

    rootEl.querySelectorAll('[data-flt-join]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const r = filterRules.find((x) => x.id === sel.dataset.fltJoin);
        if (r) {
          r.join = sel.value === 'or' ? 'or' : 'and';
          refreshTableOnly();
        }
      });
    });

    rootEl.querySelectorAll('[data-flt-field]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const r = filterRules.find((x) => x.id === sel.dataset.fltField);
        if (r) {
          r.field = sel.value;
          refreshTableOnly();
        }
      });
    });

    rootEl.querySelectorAll('[data-flt-op]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const r = filterRules.find((x) => x.id === sel.dataset.fltOp);
        if (r) {
          r.op = sel.value === 'is' ? 'is' : 'contains';
          refreshTableOnly();
        }
      });
    });

    rootEl.querySelectorAll('[data-flt-val]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const r = filterRules.find((x) => x.id === inp.dataset.fltVal);
        if (r) {
          r.value = inp.value;
          refreshTableOnly();
        }
      });
    });

    rootEl.querySelectorAll('[data-flt-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterRules = filterRules.filter((x) => x.id !== btn.dataset.fltDel);
        render();
      });
    });
  }

  function collectClassFormIntoDraft() {
    classDraft.name = rootEl.querySelector('#cls-form-name')?.value || '';
    classDraft.code = rootEl.querySelector('#cls-form-code')?.value || '';
    classDraft.level = rootEl.querySelector('#cls-form-level')?.value || '';
    classDraft.teacher = rootEl.querySelector('#cls-form-teacher')?.value || '';
    classDraft.syllabus = rootEl.querySelector('#cls-form-syllabus')?.value || '';
    classDraft.startDate = rootEl.querySelector('#cls-form-start')?.value || '';
    classDraft.endDate = rootEl.querySelector('#cls-form-end')?.value || '';
    classDraft.location = rootEl.querySelector('#cls-form-location')?.value || '';
    classDraft.room = rootEl.querySelector('#cls-form-room')?.value || '';
    classDraft.note = rootEl.querySelector('#cls-form-note')?.value || '';
    const archEl = rootEl.querySelector('#cls-form-archived');
    if (archEl) classDraft.archived = Boolean(archEl.checked);
  }

  function collectStudentFormIntoDraft() {
    studentDraft.name = rootEl.querySelector('#stu-form-name')?.value || '';
    studentDraft.age = rootEl.querySelector('#stu-form-age')?.value || '';
    studentDraft.contact = rootEl.querySelector('#stu-form-contact')?.value || '';
    studentDraft.entryLevel = rootEl.querySelector('#stu-form-entry')?.value || '';
    studentDraft.targetLevel = rootEl.querySelector('#stu-form-target')?.value || '';
    studentDraft.note = rootEl.querySelector('#stu-form-note')?.value || '';
  }

  async function submitStudentForm({ addAnother = false } = {}) {
    collectStudentFormIntoDraft();
    const form = rootEl.querySelector('#stu-drawer-form');
    if (form && !form.reportValidity()) return;
    drawerBusy = true;
    drawerError = '';
    renderDrawerOnly();
    try {
      const keepClasses = [...(studentDraft.classIds || [])];
      const res = await saveStudentItem(studentDraft);
      classes = res.classes;
      students = res.students;
      if (addAnother) {
        studentDraft = createDefaultStudentDraft(keepClasses);
        drawerBusy = false;
        render();
        rootEl.querySelector('#stu-form-name')?.focus();
      } else {
        activeDrawer = null;
        drawerBusy = false;
        render();
      }
    } catch (err) {
      drawerBusy = false;
      drawerError = err?.message || 'Cannot save student.';
      renderDrawerOnly();
    }
  }

  function bindDrawerEvents() {
    rootEl.querySelectorAll('[data-drawer-close]').forEach((btn) => {
      btn.addEventListener('click', closeDrawer);
    });

    rootEl.querySelector('#cls-drawer-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'cls-drawer-backdrop') closeDrawer();
    });

    if (activeDrawer === 'class') {
      const bindSuggestPicks = (fieldName) => {
        const slotEl = rootEl.querySelector(`#cls-suggest-slot-${fieldName}`);
        if (!slotEl) return;
        slotEl.querySelectorAll('[data-suggest-pick]').forEach((optBtn) => {
          optBtn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            const val = optBtn.dataset.suggestVal || '';
            const targetInp = rootEl.querySelector(`#cls-form-${fieldName}`);
            if (targetInp) {
              targetInp.value = val;
              classDraft[fieldName] = val;
            }
            openSuggestField = '';
            slotEl.innerHTML = '';
          });
        });
      };

      const refreshSuggestSlot = (fieldName) => {
        const slotEl = rootEl.querySelector(`#cls-suggest-slot-${fieldName}`);
        if (!slotEl) return;
        const inp = rootEl.querySelector(`#cls-form-${fieldName}`);
        const curVal = inp?.value || '';
        slotEl.innerHTML = renderSuggestMenuHtml(fieldName, curVal);
        bindSuggestPicks(fieldName);
      };

      ['level', 'syllabus'].forEach((fieldName) => {
        const inp = rootEl.querySelector(`#cls-form-${fieldName}`);
        if (!inp) return;
        inp.addEventListener('focus', () => {
          openCalTarget = '';
          openTimeMenuKey = '';
          openSuggestField = fieldName;
          refreshSuggestSlot(fieldName);
        });
        inp.addEventListener('input', () => {
          classDraft[fieldName] = inp.value;
          openSuggestField = fieldName;
          refreshSuggestSlot(fieldName);
        });
        inp.addEventListener('blur', () => {
          setTimeout(() => {
            if (openSuggestField === fieldName) {
              openSuggestField = '';
              refreshSuggestSlot(fieldName);
            }
          }, 120);
        });
        bindSuggestPicks(fieldName);
      });

      rootEl.querySelector('#cls-regen-code-btn')?.addEventListener('click', () => {
        collectClassFormIntoDraft();
        classDraft.code = generateRandomShortCode();
        renderDrawerOnly();
      });

      const formatTypedDateInput = (inp, e) => {
        if (e.inputType && e.inputType.startsWith('delete')) return;
        const digits = inp.value.replace(/\D/g, '').slice(0, 8);
        if (digits.length >= 5) {
          inp.value = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
        } else if (digits.length >= 3) {
          inp.value = `${digits.slice(0, 2)}/${digits.slice(2)}`;
        }
      };

      rootEl.querySelector('#cls-form-start')?.addEventListener('input', (e) => formatTypedDateInput(e.target, e));
      rootEl.querySelector('#cls-form-end')?.addEventListener('input', (e) => formatTypedDateInput(e.target, e));

      rootEl.querySelectorAll('[data-open-cal]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          collectClassFormIntoDraft();
          openSuggestField = '';
          openTimeMenuKey = '';
          const targetKey = btn.dataset.openCal;
          if (openCalTarget === targetKey) {
            openCalTarget = '';
          } else {
            openCalTarget = targetKey;
            const curIso = parseDisplayDateToIso(targetKey === 'start' ? classDraft.startDate : classDraft.endDate);
            const seed = curIso ? new Date(`${curIso}T00:00:00`) : new Date();
            calViewYear = seed.getFullYear();
            calViewMonth = seed.getMonth();
          }
          renderDrawerOnly();
        });
      });

      rootEl.querySelector('[data-cal-pop]')?.addEventListener('click', (e) => e.stopPropagation());

      rootEl.querySelectorAll('[data-cal-nav]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          collectClassFormIntoDraft();
          const step = Number(btn.dataset.calNav || 0);
          const shifted = new Date(calViewYear, calViewMonth + step, 1);
          calViewYear = shifted.getFullYear();
          calViewMonth = shifted.getMonth();
          renderDrawerOnly();
        });
      });

      rootEl.querySelectorAll('[data-cal-pick]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          collectClassFormIntoDraft();
          const targetKey = btn.dataset.calPick;
          const val = btn.dataset.calVal || '';
          if (targetKey === 'start') classDraft.startDate = val;
          else if (targetKey === 'end') classDraft.endDate = val;
          openCalTarget = '';
          renderDrawerOnly();
        });
      });

      rootEl.querySelectorAll('[data-slot-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          collectClassFormIntoDraft();
          clearDrawerSubPopups();
          const [idxStr, dayId] = btn.dataset.slotDay.split(':');
          const idx = Number(idxStr);
          const slot = classDraft.timeSlots[idx];
          if (!slot) return;
          const isAlreadyOn = Array.isArray(slot.days) && slot.days[0] === dayId;
          slot.days = isAlreadyOn ? [] : [dayId];
          renderDrawerOnly();
        });
      });

      rootEl.querySelectorAll('[data-time-trigger]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          collectClassFormIntoDraft();
          openSuggestField = '';
          openCalTarget = '';
          const key = btn.dataset.timeTrigger;
          openTimeMenuKey = openTimeMenuKey === key ? '' : key;
          renderDrawerOnly();
          if (openTimeMenuKey) {
            const menu = rootEl.querySelector(`[data-time-menu="${openTimeMenuKey}"]`);
            const chosen = menu?.querySelector('.is-selected') || menu?.querySelector('[data-time-val="3:00 PM"]');
            chosen?.scrollIntoView({ block: 'center' });
          }
        });
      });

      rootEl.querySelectorAll('[data-time-pick]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          collectClassFormIntoDraft();
          const [idxStr, side] = btn.dataset.timePick.split(':');
          const idx = Number(idxStr);
          const val = btn.dataset.timeVal || '';
          if (classDraft.timeSlots[idx]) {
            if (side === 'start') classDraft.timeSlots[idx].startTime = val;
            else classDraft.timeSlots[idx].endTime = val;
          }
          openTimeMenuKey = '';
          renderDrawerOnly();
        });
      });

      rootEl.querySelector('#cls-drawer-panel')?.addEventListener('click', (e) => {
        if (!e.target.closest('.cls-time-dd-wrap') && !e.target.closest('.cls-date-wrap')) {
          if (openTimeMenuKey || openCalTarget) {
            collectClassFormIntoDraft();
            openTimeMenuKey = '';
            openCalTarget = '';
            renderDrawerOnly();
          }
        }
      });

      rootEl.querySelector('#cls-add-slot-btn')?.addEventListener('click', () => {
        collectClassFormIntoDraft();
        clearDrawerSubPopups();
        if (classDraft.timeSlots.length < 7) {
          const prev = classDraft.timeSlots[classDraft.timeSlots.length - 1] || {};
          classDraft.timeSlots.push({
            days: [],
            startTime: prev.startTime || '',
            endTime: prev.endTime || ''
          });
          renderDrawerOnly();
        }
      });

      rootEl.querySelectorAll('[data-slot-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          collectClassFormIntoDraft();
          clearDrawerSubPopups();
          const idx = Number(btn.dataset.slotDel);
          classDraft.timeSlots.splice(idx, 1);
          if (classDraft.timeSlots.length === 0) {
            classDraft.timeSlots.push({ days: [], startTime: '', endTime: '' });
          }
          renderDrawerOnly();
        });
      });

      rootEl.querySelector('#cls-drawer-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        collectClassFormIntoDraft();
        clearDrawerSubPopups();
        const startRaw = String(classDraft.startDate || '').trim();
        const endRaw = String(classDraft.endDate || '').trim();
        const startIso = parseDisplayDateToIso(startRaw);
        const endIso = parseDisplayDateToIso(endRaw);
        if ((startRaw && !startIso) || (endRaw && !endIso)) {
          drawerError =
            getLang() === 'vi'
              ? 'Ngày học không hợp lệ (cần đúng định dạng dd/mm/yyyy).'
              : 'Invalid date format (please use dd/mm/yyyy).';
          renderDrawerOnly();
          return;
        }
        drawerBusy = true;
        drawerError = '';
        renderDrawerOnly();
        try {
          const res = await saveClassItem({
            ...classDraft,
            startDate: startIso,
            endDate: endIso
          });
          classes = res.classes;
          students = res.students;
          activeDrawer = null;
          drawerBusy = false;
          render();
        } catch (err) {
          drawerBusy = false;
          drawerError = err?.message || 'Cannot save class.';
          renderDrawerOnly();
        }
      });
    } else if (activeDrawer === 'student') {
      rootEl.querySelectorAll('[data-stu-class-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          collectStudentFormIntoDraft();
          const cid = btn.dataset.stuClassToggle;
          const set = new Set(studentDraft.classIds || []);
          if (set.has(cid)) set.delete(cid);
          else set.add(cid);
          studentDraft.classIds = Array.from(set);
          renderDrawerOnly();
        });
      });

      rootEl.querySelector('#stu-save-next-btn')?.addEventListener('click', () => {
        submitStudentForm({ addAnother: true });
      });

      rootEl.querySelector('#stu-drawer-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        submitStudentForm({ addAnother: false });
      });
    } else if (activeDrawer === 'enroll') {
      rootEl.querySelector('#cls-enroll-search')?.addEventListener('input', (e) => {
        enrollQuery = e.target.value;
        renderDrawerOnly();
        const inp = rootEl.querySelector('#cls-enroll-search');
        if (inp) {
          inp.focus();
          inp.setSelectionRange(enrollQuery.length, enrollQuery.length);
        }
      });

      rootEl.querySelectorAll('[data-enroll-stu]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const st = students.find((s) => s.id === btn.dataset.enrollStu);
          const selCls = getSelectedClass();
          if (!st || !selCls) return;
          drawerBusy = true;
          renderDrawerOnly();
          try {
            const nextIds = Array.from(new Set([...(st.classIds || []), selCls.id]));
            const res = await saveStudentItem({ ...st, classIds: nextIds });
            classes = res.classes;
            students = res.students;
            drawerBusy = false;
            render();
          } catch (err) {
            drawerBusy = false;
            drawerError = err?.message || 'Cannot enroll student.';
            renderDrawerOnly();
          }
        });
      });
    }
  }

  function bindWorkspaceEvents() {
    rootEl.querySelector('#cls-back-lib-btn')?.addEventListener('click', () => {
      onBackToLauncher?.();
    });

    rootEl.querySelectorAll('[data-cls-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTheme = applyTheme(btn.dataset.clsTheme);
        render();
      });
    });

    rootEl.querySelector('#cls-grid-btn')?.addEventListener('click', () => {
      gridOn = applyGrid(!gridOn);
      render();
    });

    rootEl.querySelector('#cls-lang-btn')?.addEventListener('click', () => {
      toggleLang();
    });

    rootEl.querySelector('#cls-apollo-btn')?.addEventListener('click', () => {
      apolloCopilot?.toggle();
    });

    rootEl.querySelectorAll('[data-cls-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.clsTab;
        if (!nextTab || (nextTab === activeTab && !selectedClassId)) return;
        activeTab = nextTab;
        selectedClassId = '';
        filterRules = [];
        filterOpen = false;
        searchQuery = '';
        onSelectClassUrl?.('');
        render();
      });
    });

    rootEl.querySelector('#cls-crumb-all')?.addEventListener('click', () => {
      selectedClassId = '';
      filterRules = [];
      filterOpen = false;
      searchQuery = '';
      onSelectClassUrl?.('');
      render();
    });

    rootEl.querySelector('#cls-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      refreshTableOnly();
    });

    const selCls = getSelectedClass();
    rootEl.querySelector('#cls-detail-edit-btn')?.addEventListener('click', () => {
      if (selCls) openClassDrawer(selCls);
    });
    rootEl.querySelector('#cls-tb-edit-btn')?.addEventListener('click', () => {
      if (selCls) openClassDrawer(selCls);
    });
    rootEl.querySelector('#cls-detail-enroll-btn')?.addEventListener('click', () => {
      if (selCls) openEnrollDrawer();
    });

    rootEl.querySelector('#cls-primary-add-btn')?.addEventListener('click', () => {
      if (selCls && activeTab === 'classes') {
        openStudentDrawer(null, [selCls.id]);
      } else if (activeTab === 'students') {
        openStudentDrawer(null, []);
      } else {
        openClassDrawer(null);
      }
    });

    bindFilterEvents();
    bindTableEvents();
  }

  function handleDocClick() {
    if (filterOpen) {
      filterOpen = false;
      render();
    }
  }

  function handleKeydown(e) {
    if (e.key === 'Escape') {
      if (openTimeMenuKey || openCalTarget || openSuggestField) {
        e.preventDefault();
        collectClassFormIntoDraft();
        clearDrawerSubPopups();
        renderDrawerOnly();
      } else if (activeDrawer) {
        e.preventDefault();
        closeDrawer();
      } else if (filterOpen) {
        e.preventDefault();
        filterOpen = false;
        render();
      }
    }
  }

  function handleClassesUpdated(e) {
    if (unmounted || !e?.detail) return;
    if (Array.isArray(e.detail.classes)) classes = e.detail.classes;
    if (Array.isArray(e.detail.students)) students = e.detail.students;
    loading = false;
    loadError = '';
    render();
  }

  document.addEventListener('click', handleDocClick);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('dk-classes-updated', handleClassesUpdated);
  const unsubLang = onLangChange(() => {
    if (!unmounted) render();
  });

  render();
  fetchClassesData()
    .then((data) => {
      if (unmounted) return;
      classes = data.classes;
      students = data.students;
      loading = false;
      render();
    })
    .catch((err) => {
      if (unmounted) return;
      loading = false;
      loadError = err?.message || 'Cannot load classes.';
      render();
    });

  return function unmountClassesPresenter() {
    unmounted = true;
    document.removeEventListener('click', handleDocClick);
    window.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('dk-classes-updated', handleClassesUpdated);
    unsubLang();
  };
}
