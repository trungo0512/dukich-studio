import { t, onLangChange } from '../lib/i18n.js';
import {
  buildWorkspaceCatalogSnapshot,
  hasUsableApolloKey,
  initApolloVaultConfig,
  loadApolloConfig,
  streamApolloChat
} from '../lib/apolloAi.js';
import { markdownToSafeHtml, safeSetHTML, sanitizeNoDashes } from '../lib/apolloSanitizer.js';
import { extractApolloActions } from '../lib/apolloActions.js';
import { fetchClassesData, saveClassItem, saveStudentItem } from '../lib/classes.js';
import { createApolloSettingsDialog } from './apolloSettingsDialog.js';

const APOLLO_ICONS = {
  spark:
    '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M9 2.2 10.6 6.8 15.2 8.4l-4.6 1.6L9 14.6l-1.6-4.6L2.8 8.4l4.6-1.6L9 2.2Z"/><circle cx="14.2" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>',
  gear:
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.9v1.3M8 12.8v1.3M3.7 3.7l.9.9M11.4 11.4l.9.9M1.9 8h1.3M12.8 8h1.3M3.7 12.3l.9-.9M11.4 4.6l.9-.9"/></svg>',
  trash:
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 4.4h10.4M6 4.4V3a.8.8 0 0 1 .8-.8h2.4a.8.8 0 0 1 .8.8v1.4M4.3 4.4l.6 8.2a1 1 0 0 0 1 .9h4.2a1 1 0 0 0 1-.9l.6-8.2"/></svg>',
  minimize:
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 6 4.5 4.5L12.5 6"/></svg>',
  send:
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3M4 7l4-4 4 4"/></svg>',
  stop:
    '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="4" width="8" height="8" rx="1.6"/></svg>'
};

export function createApolloCopilot({ onOpenDeck, onOpenNote } = {}) {
  const supportsPopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  const drawer = document.createElement('dialog');
  drawer.id = 'apollo-copilot-drawer';
  drawer.className = 'apollo-drawer';
  if (supportsPopover) {
    drawer.setAttribute('popover', 'manual');
  }
  drawer.setAttribute('aria-labelledby', 'apollo-drawer-title');

  const settingsDlg = createApolloSettingsDialog({
    onConfigSaved: () => syncStatusUi()
  });

  const AUTO_INSERT_STORAGE_KEY = 'dk-studio-apollo-auto-insert-v1';
  let isOpen = false;
  let visible = true;
  let streaming = false;
  let activeAbort = null;
  let closeTimer = null;
  let autoInsert = (() => {
    try {
      return localStorage.getItem(AUTO_INSERT_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  })();
  let messages = [];
  let context = {
    kind: 'library',
    label: 'Library',
    getSnapshot: () => ({ mode: 'library' }),
    onApplyAction: null
  };

  drawer.innerHTML = `
    <div class="apollo-drawer-inner">
      <header class="apollo-head">
        <div class="apollo-head-id">
          <span class="apollo-logo-dot" aria-hidden="true">${APOLLO_ICONS.spark}</span>
          <div class="apollo-head-text">
            <div class="apollo-head-row">
              <h2 id="apollo-drawer-title" class="apollo-title">${t('apolloShort')}</h2>
              <span class="apollo-ctx-pill" id="apollo-ctx-pill">Library</span>
            </div>
            <p class="apollo-scope-line">${t('apolloScopeNote')}</p>
          </div>
        </div>
        <div class="apollo-head-actions">
          <button type="button" class="apollo-icon-btn" id="apollo-open-settings" title="${t('apolloOpenSettings')}" aria-label="${t('apolloOpenSettings')}">
            ${APOLLO_ICONS.gear}
            <span class="apollo-key-dot" id="apollo-key-dot" aria-hidden="true"></span>
          </button>
          <button type="button" class="apollo-icon-btn" id="apollo-clear-chat" title="${t('apolloClearChat')}" aria-label="${t('apolloClearChat')}">
            ${APOLLO_ICONS.trash}
          </button>
          <button
            type="button"
            class="apollo-icon-btn"
            id="apollo-close-btn"
            title="Minimize (Ctrl+J)"
            aria-label="Minimize"
          >
            ${APOLLO_ICONS.minimize}
          </button>
        </div>
      </header>

      <div class="apollo-key-banner" id="apollo-key-banner" hidden>
        <span>${t('apolloNeedKeyBanner')}</span>
        <button type="button" class="ctrl-btn is-active" id="apollo-banner-cfg-btn">${t('apolloOpenSettings')}</button>
      </div>

      <div class="apollo-feed" id="apollo-feed" role="log" aria-live="polite"></div>

      <form class="apollo-compose" id="apollo-compose-form">
        <textarea
          id="apollo-input"
          class="apollo-input"
          rows="2"
          placeholder="${t('apolloInputPh')}"
          aria-label="${t('apolloInputPh')}"
        ></textarea>
        <div class="apollo-compose-foot">
          <div class="apollo-compose-meta">
            <span class="apollo-model-tag" id="apollo-model-tag"></span>
            <button
              type="button"
              class="apollo-auto-btn"
              id="apollo-auto-insert-btn"
              aria-pressed="true"
              title="${t('apolloAutoInsertTip')}"
              hidden
            >
              <span class="apollo-auto-dot" aria-hidden="true"></span>
              <span id="apollo-auto-insert-lbl">${t('apolloAutoInsert')}</span>
            </button>
          </div>
          <div class="apollo-compose-btns">
            <button type="button" class="apollo-stop-btn" id="apollo-stop-btn" hidden>
              ${APOLLO_ICONS.stop}
              <span>${t('apolloStop')}</span>
            </button>
            <button type="submit" class="apollo-send-btn" id="apollo-send-btn" title="${t('apolloSend')}">
              ${APOLLO_ICONS.send}
              <span>${t('apolloSend')}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(drawer);

  const feedEl = drawer.querySelector('#apollo-feed');
  const ctxPillEl = drawer.querySelector('#apollo-ctx-pill');
  const keyBannerEl = drawer.querySelector('#apollo-key-banner');
  const keyDotEl = drawer.querySelector('#apollo-key-dot');
  const modelTagEl = drawer.querySelector('#apollo-model-tag');
  const autoInsertBtnEl = drawer.querySelector('#apollo-auto-insert-btn');
  const autoInsertLblEl = drawer.querySelector('#apollo-auto-insert-lbl');
  const formEl = drawer.querySelector('#apollo-compose-form');
  const inputEl = drawer.querySelector('#apollo-input');
  const sendBtnEl = drawer.querySelector('#apollo-send-btn');
  const stopBtnEl = drawer.querySelector('#apollo-stop-btn');

  function syncAutoInsertUi() {
    if (!autoInsertBtnEl) return;
    const isNote = context?.kind === 'note';
    autoInsertBtnEl.hidden = !isNote;
    autoInsertBtnEl.classList.toggle('is-on', autoInsert);
    autoInsertBtnEl.setAttribute('aria-pressed', String(autoInsert));
    autoInsertBtnEl.title = t('apolloAutoInsertTip');
    if (autoInsertLblEl) autoInsertLblEl.textContent = t('apolloAutoInsert');
  }

  function syncTriggerButtons() {
    const hasKey = hasUsableApolloKey();
    document.querySelectorAll('.apollo-trigger-btn').forEach((btn) => {
      btn.classList.toggle('is-active', isOpen);
      btn.classList.toggle('needs-key', !hasKey);
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  function syncStatusUi() {
    const cfg = loadApolloConfig();
    const usable = hasUsableApolloKey(cfg);
    keyBannerEl.hidden = usable;
    keyDotEl.classList.toggle('is-ready', usable);
    modelTagEl.textContent = usable ? `${cfg.provider} · ${cfg.model}` : t('apolloNoKey');
    ctxPillEl.textContent = context?.label || 'Library';
    syncAutoInsertUi();
    syncTriggerButtons();
  }

  async function executeBuiltinCreateAction(action, msg = null) {
    if (action.type === 'create_deck') {
      const resp = await fetch('/@api/create-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderId: action.folderId || 'slide-decks',
          subfolderId: action.subfolderId || '',
          title: action.title,
          subtitle: action.subtitle || ''
        })
      });
      const created = await resp.json().catch(() => ({}));
      if (!resp.ok || !created.ok || !created.slug || !created.relDir) {
        throw new Error(created.error || 'Cannot create Slide Deck.');
      }
      const saveResp = await fetch('/@api/save-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relDir: created.relDir,
          deckData: {
            title: action.title,
            subtitle: action.subtitle || '',
            defaultTheme: 'du-kich',
            defaultGrid: true,
            slides: action.slides
          }
        })
      });
      const saved = await saveResp.json().catch(() => ({}));
      if (!saveResp.ok || !saved.ok) {
        throw new Error(saved.error || 'Cannot save generated slides.');
      }
      onOpenDeck?.(created.slug, 1);
      return true;
    }

    if (action.type === 'create_note') {
      const resp = await fetch('/@api/notes/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: action.title,
          subtitle: action.subtitle || ''
        })
      });
      const created = await resp.json().catch(() => ({}));
      if (!resp.ok || !created.ok || !created.slug) {
        throw new Error(created.error || 'Cannot create Word Note.');
      }
      const saveResp = await fetch('/@api/notes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: created.slug,
          title: action.title,
          subtitle: action.subtitle || '',
          doc: {
            version: 1,
            pageStyle: 'a4',
            fontFamily: 'inter',
            pages: [
              {
                id: 'p-1',
                content: {
                  type: 'doc',
                  content: action.nodes
                }
              }
            ]
          }
        })
      });
      const saved = await saveResp.json().catch(() => ({}));
      if (!saveResp.ok || !saved.ok) {
        throw new Error(saved.error || 'Cannot save generated note.');
      }
      onOpenNote?.(created.slug, 1);
      return true;
    }

    if (action.type === 'create_class') {
      const savedClassRes = await saveClassItem({
        name: action.name,
        code: action.code || '',
        teacher: action.teacher || '',
        level: action.level || '',
        syllabus: action.syllabus || '',
        location: action.location || '',
        room: action.room || '',
        startDate: action.startDate || '',
        endDate: action.endDate || '',
        timeSlots: Array.isArray(action.timeSlots) ? action.timeSlots : [],
        note: action.note || ''
      });
      if (msg && savedClassRes?.item?.id) {
        msg.lastCreatedClassId = savedClassRes.item.id;
      }

      let latestSaved = savedClassRes;
      if (Array.isArray(action.students) && action.students.length > 0 && savedClassRes?.item?.id) {
        const createdId = savedClassRes.item.id;
        for (const st of action.students) {
          if (!st || !st.name) continue;
          latestSaved = await saveStudentItem({
            name: st.name,
            age: st.age ?? '',
            contact: st.contact || '',
            classIds: [createdId],
            entryLevel: st.entryLevel || '',
            targetLevel: st.targetLevel || '',
            note: st.note || ''
          });
        }
      }

      window.dispatchEvent(
        new CustomEvent('dk-classes-updated', {
          detail: { classes: latestSaved.classes, students: latestSaved.students, createdClass: savedClassRes.item }
        })
      );
      return true;
    }

    if (action.type === 'create_student' || action.type === 'create_students') {
      const resolveClassIds = (refs, classesList) => {
        if (!Array.isArray(refs) || refs.length === 0) return [];
        const matched = [];
        for (const rawRef of refs) {
          const needle = String(rawRef || '').replace(/^@/, '').trim().toLowerCase();
          if (!needle) continue;
          let found = classesList.find((c) => String(c.id || '').toLowerCase() === needle);
          if (!found) {
            found = classesList.find((c) => String(c.code || '').toLowerCase() === needle);
          }
          if (!found) {
            found = classesList.find((c) => String(c.name || '').trim().toLowerCase() === needle);
          }
          if (!found) {
            const partials = classesList.filter((c) => String(c.name || '').toLowerCase().includes(needle));
            if (partials.length === 1) found = partials[0];
          }
          if (found && !matched.includes(found.id)) matched.push(found.id);
        }
        return matched;
      };

      const { classes: liveClasses } = await fetchClassesData();
      const studentPayloads = action.type === 'create_student' ? [action.student] : action.students;
      let latestResult = null;
      for (const st of studentPayloads) {
        if (!st || !st.name) continue;
        let classIds = resolveClassIds(st.classRefs, liveClasses);
        if (classIds.length === 0 && msg?.lastCreatedClassId) {
          classIds = [msg.lastCreatedClassId];
        }
        latestResult = await saveStudentItem({
          name: st.name,
          age: st.age ?? '',
          contact: st.contact || '',
          classIds,
          entryLevel: st.entryLevel || '',
          targetLevel: st.targetLevel || '',
          note: st.note || ''
        });
      }
      if (!latestResult) throw new Error('No valid student data to save.');
      window.dispatchEvent(
        new CustomEvent('dk-classes-updated', {
          detail: { classes: latestResult.classes, students: latestResult.students }
        })
      );
      return true;
    }

    return false;
  }

  function formatActionCardMeta(act) {
    if (!act || typeof act !== 'object') return '';
    if (act.type === 'create_class') {
      const parts = [
        act.level,
        act.teacher,
        act.location,
        Array.isArray(act.students) && act.students.length > 0 ? `${act.students.length} students` : ''
      ].filter(Boolean);
      return parts.join(' - ');
    }
    if (act.type === 'create_student') {
      const st = act.student || {};
      const lvl = st.entryLevel && st.targetLevel
        ? `${st.entryLevel} -> ${st.targetLevel}`
        : st.entryLevel || st.targetLevel || '';
      return [st.name, lvl].filter(Boolean).join(' - ');
    }
    if (act.type === 'create_students') {
      const list = Array.isArray(act.students) ? act.students : [];
      const names = list.slice(0, 4).map((s) => s.name).filter(Boolean);
      if (names.length === 0) return '';
      return `${names.join(', ')}${list.length > 4 ? ` +${list.length - 4}` : ''}`;
    }
    if (act.type === 'create_deck') {
      return `${Array.isArray(act.slides) ? act.slides.length : 0} slides`;
    }
    if (act.type === 'create_note') {
      return `${Array.isArray(act.nodes) ? act.nodes.length : 0} blocks`;
    }
    return '';
  }

  async function runActionCard(msg, idx, btnEl) {
    const action = msg.actions?.[idx];
    if (!action || msg.appliedMap?.[idx]) return;
    btnEl.disabled = true;
    try {
      let handled = false;
      const builtinTypes = new Set(['create_deck', 'create_note', 'create_class', 'create_student', 'create_students']);
      if (builtinTypes.has(action.type)) {
        handled = await executeBuiltinCreateAction(action, msg);
      } else if (typeof context?.onApplyAction === 'function') {
        handled = await context.onApplyAction(action);
      }
      if (handled) {
        msg.appliedMap = { ...(msg.appliedMap || {}), [idx]: true };
        renderMessages();
      } else {
        throw new Error('Mo dung Slide Deck hoac Word Note de ap dung hanh dong nay.');
      }
    } catch (err) {
      btnEl.disabled = false;
      window.alert(err?.message || 'Khong the ap dung hanh dong nay.');
    }
  }

  function renderMessages() {
    feedEl.innerHTML = '';
    if (messages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'apollo-empty';
      const title = document.createElement('strong');
      title.textContent = t('apolloFull');
      const desc = document.createElement('p');
      desc.textContent = t('apolloWelcomeDesc');
      empty.append(title, desc);
      feedEl.appendChild(empty);
      return;
    }

    for (const msg of messages) {
      const row = document.createElement('div');
      row.className = `apollo-msg is-${msg.role}${msg.error ? ' is-error' : ''}`;

      if (msg.role === 'user') {
        const bubble = document.createElement('div');
        bubble.className = 'apollo-msg-bubble';
        bubble.textContent = sanitizeNoDashes(msg.content);
        row.appendChild(bubble);
      } else {
        const { displayText, actions, hasPendingAction } = extractApolloActions(msg.content);
        msg.actions = actions;

        if (!msg.error && !displayText && streaming && msg === messages[messages.length - 1]) {
          const typingLine = document.createElement('div');
          typingLine.className = 'apollo-typing-line';
          typingLine.setAttribute('role', 'status');
          const labelSpan = document.createElement('span');
          labelSpan.className = 'apollo-typing-text';
          labelSpan.textContent = (hasPendingAction ? t('apolloPreparingAction') : t('apolloThinking')).replace(/\.+$/, '');
          const dotsSpan = document.createElement('span');
          dotsSpan.className = 'apollo-typing-dots';
          dotsSpan.setAttribute('aria-hidden', 'true');
          dotsSpan.innerHTML = '<span></span><span></span><span></span>';
          typingLine.append(labelSpan, dotsSpan);
          row.appendChild(typingLine);
        } else {
          const bubble = document.createElement('div');
          bubble.className = 'apollo-msg-bubble';
          const bodyEl = document.createElement('div');
          bodyEl.className = 'apollo-md-body';

          if (msg.error) {
            bodyEl.textContent = sanitizeNoDashes(msg.error);
          } else if (displayText) {
            const safeHtml = markdownToSafeHtml(displayText);
            void safeSetHTML(bodyEl, safeHtml);
          }
          bubble.appendChild(bodyEl);

          if (actions.length > 0) {
            actions.forEach((act, idx) => {
              const card = document.createElement('div');
              card.className = 'apollo-action-card';

              const head = document.createElement('div');
              head.className = 'apollo-action-head';

              const sum = document.createElement('span');
              sum.className = 'apollo-action-sum';
              sum.textContent = act.summary;

              const applyBtn = document.createElement('button');
              applyBtn.type = 'button';
              applyBtn.className = `apollo-apply-btn ${msg.appliedMap?.[idx] ? 'is-done' : ''}`;
              applyBtn.disabled = Boolean(msg.appliedMap?.[idx]) || streaming;
              applyBtn.textContent = msg.autoAppliedMap?.[idx]
                ? t('apolloAutoApplied')
                : msg.appliedMap?.[idx]
                  ? t('apolloApplied')
                  : t('apolloApply');
              applyBtn.addEventListener('click', () => runActionCard(msg, idx, applyBtn));

              head.append(sum, applyBtn);
              card.appendChild(head);

              const metaText = formatActionCardMeta(act);
              if (metaText) {
                const metaEl = document.createElement('div');
                metaEl.className = 'apollo-action-meta';
                metaEl.textContent = metaText;
                card.appendChild(metaEl);
              }

              bubble.appendChild(card);
            });
          }

          row.appendChild(bubble);
        }
      }

      feedEl.appendChild(row);
    }

    feedEl.scrollTop = feedEl.scrollHeight;
  }

  function syncStreamingUi() {
    sendBtnEl.hidden = streaming;
    stopBtnEl.hidden = !streaming;
    inputEl.readOnly = streaming;
  }

  async function submitPrompt() {
    const rawText = sanitizeNoDashes(inputEl.value).trim();
    if (!rawText || streaming) return;

    if (!hasUsableApolloKey()) {
      settingsDlg.open();
      return;
    }

    inputEl.value = '';
    messages.push({ id: `u-${Date.now()}`, role: 'user', content: rawText });
    const assistantMsg = { id: `a-${Date.now()}`, role: 'assistant', content: '', actions: [], appliedMap: {}, error: '' };
    messages.push(assistantMsg);
    streaming = true;
    syncStreamingUi();
    renderMessages();

    const ac = new AbortController();
    activeAbort = ac;

    let contextSnapshot = null;
    try {
      contextSnapshot = typeof context?.getSnapshot === 'function' ? context.getSnapshot() : { mode: context?.kind || 'library' };
    } catch {}

    let workspaceCatalog = null;
    try {
      workspaceCatalog = await buildWorkspaceCatalogSnapshot();
    } catch {}

    await streamApolloChat({
      messages: messages
        .filter((m) => m !== assistantMsg && !m.error && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content })),
      contextSnapshot,
      workspaceCatalog,
      signal: ac.signal,
      onDelta: (delta) => {
        assistantMsg.content += delta;
        renderMessages();
      },
      onDone: async () => {
        streaming = false;
        activeAbort = null;
        await autoApplyNoteActions(assistantMsg);
        syncStreamingUi();
        renderMessages();
      },
      onError: (errMsg) => {
        streaming = false;
        activeAbort = null;
        assistantMsg.error = errMsg;
        syncStreamingUi();
        renderMessages();
      }
    });
  }

  let dockResizeObserver = null;
  let observedDockEl = null;
  let openSyncTimer = null;

  function detachDockObserver() {
    if (dockResizeObserver) {
      dockResizeObserver.disconnect();
      dockResizeObserver = null;
    }
    observedDockEl = null;
  }

  function attachDockObserver(el) {
    if (typeof ResizeObserver === 'undefined' || !el) return;
    if (observedDockEl === el && dockResizeObserver) return;
    detachDockObserver();
    observedDockEl = el;
    dockResizeObserver = new ResizeObserver(() => {
      if (isOpen) syncDockBounds();
    });
    dockResizeObserver.observe(el);
  }

  function syncDockBounds() {
    if (typeof window === 'undefined') return;
    const dashSidebar = document.querySelector('.dash-sidebar');
    if (dashSidebar) {
      const r = dashSidebar.getBoundingClientRect();
      if (r.width >= 160 && r.left >= -2) {
        attachDockObserver(dashSidebar);
        drawer.classList.add('is-docked-sidebar');
        drawer.style.setProperty('--apollo-dock-left', `${Math.max(0, Math.round(r.left))}px`);
        drawer.style.setProperty('--apollo-dock-top', `${Math.max(0, Math.round(r.top))}px`);
        drawer.style.setProperty('--apollo-dock-w', `${Math.round(r.width)}px`);
        drawer.style.setProperty('--apollo-dock-h', `${Math.round(r.height)}px`);
        return;
      }
    }

    drawer.classList.remove('is-docked-sidebar');
    const noteLeft = document.querySelector('.note-left-pane');
    if (noteLeft) {
      const r = noteLeft.getBoundingClientRect();
      const isVisiblePane = !noteLeft.classList.contains('is-collapsed') && r.width >= 120 && r.height >= 200;
      if (isVisiblePane) {
        attachDockObserver(noteLeft);
        const w = Math.round(r.width);
        drawer.classList.add('is-docked-sidebar');
        drawer.style.setProperty('--apollo-dock-left', `${Math.max(0, Math.round(r.left))}px`);
        drawer.style.setProperty('--apollo-dock-top', `${Math.max(0, Math.round(r.top))}px`);
        drawer.style.setProperty('--apollo-dock-w', `${w}px`);
        drawer.style.setProperty('--apollo-dock-h', `${Math.round(r.height)}px`);
        return;
      }
      detachDockObserver();
      const topbar = document.querySelector('.note-topbar');
      const topPx = topbar ? Math.max(0, Math.round(topbar.getBoundingClientRect().bottom)) : 0;
      drawer.style.setProperty('--apollo-dock-left', '0px');
      drawer.style.setProperty('--apollo-dock-top', `${topPx}px`);
      drawer.style.setProperty('--apollo-dock-w', `${Math.min(300, Math.round(window.innerWidth * 0.92))}px`);
      drawer.style.setProperty('--apollo-dock-h', `${Math.max(240, window.innerHeight - topPx)}px`);
      return;
    }

    detachDockObserver();
    drawer.style.setProperty('--apollo-dock-left', '0px');
    drawer.style.setProperty('--apollo-dock-top', '0px');
    drawer.style.setProperty('--apollo-dock-w', `${Math.min(280, Math.round(window.innerWidth * 0.92))}px`);
    drawer.style.setProperty('--apollo-dock-h', '100dvh');
  }

  function openDrawer() {
    if (!visible) return;
    clearTimeout(closeTimer);
    closeTimer = null;
    clearTimeout(openSyncTimer);
    openSyncTimer = null;
    isOpen = true;
    document.body.classList.add('is-apollo-open');
    syncDockBounds();
    if (supportsPopover && !drawer.matches(':popover-open')) {
      try {
        drawer.showPopover();
      } catch {
        drawer.setAttribute('open', '');
        drawer.classList.add('is-fallback-open');
      }
    } else if (!supportsPopover) {
      drawer.setAttribute('open', '');
      drawer.classList.add('is-fallback-open');
    }
    syncStatusUi();

    renderMessages();
    requestAnimationFrame(() => {
      syncDockBounds();
      drawer.classList.add('is-open');
      inputEl.focus();
    });
    openSyncTimer = setTimeout(() => {
      openSyncTimer = null;
      if (isOpen) syncDockBounds();
    }, 290);
  }

  function closeDrawer() {
    if (!isOpen) {
      document.body.classList.remove('is-apollo-open');
      return;
    }
    isOpen = false;
    clearTimeout(openSyncTimer);
    openSyncTimer = null;
    document.body.classList.remove('is-apollo-open');
    drawer.classList.remove('is-open');
    syncTriggerButtons();
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      closeTimer = null;
      if (isOpen) return;
      detachDockObserver();
      if (supportsPopover && drawer.matches(':popover-open')) {
        try {
          drawer.hidePopover();
        } catch {}
      }
      drawer.removeAttribute('open');
      drawer.classList.remove('is-fallback-open');
    }, 300);
  }

  async function autoApplyNoteActions(msg) {
    if (!msg || msg.error || !autoInsert || context?.kind !== 'note') return;
    if (typeof context?.onApplyAction !== 'function') return;
    const { actions } = extractApolloActions(msg.content);
    msg.actions = actions;
    if (!actions || actions.length === 0) return;

    const noteTypes = new Set(['insert_note_blocks', 'replace_selection_note', 'replace_page_note']);
    for (let idx = 0; idx < actions.length; idx += 1) {
      const act = actions[idx];
      if (!act || !noteTypes.has(act.type) || msg.appliedMap?.[idx]) continue;
      try {
        const ok = await context.onApplyAction(act);
        if (ok) {
          msg.appliedMap = { ...(msg.appliedMap || {}), [idx]: true };
          msg.autoAppliedMap = { ...(msg.autoAppliedMap || {}), [idx]: true };
        }
      } catch {
        // Keep manual Apply button available if direct insert fails
      }
    }
  }

  drawer.querySelector('#apollo-close-btn').addEventListener('click', closeDrawer);
  drawer.querySelector('#apollo-open-settings').addEventListener('click', () => settingsDlg.open());
  drawer.querySelector('#apollo-banner-cfg-btn').addEventListener('click', () => settingsDlg.open());
  autoInsertBtnEl?.addEventListener('click', () => {
    autoInsert = !autoInsert;
    try {
      localStorage.setItem(AUTO_INSERT_STORAGE_KEY, autoInsert ? '1' : '0');
    } catch {}
    syncAutoInsertUi();
  });
  drawer.querySelector('#apollo-clear-chat').addEventListener('click', () => {
    if (streaming) {
      activeAbort?.abort();
      streaming = false;
      syncStreamingUi();
    }
    messages = [];
    renderMessages();
  });
  stopBtnEl.addEventListener('click', () => {
    activeAbort?.abort();
    activeAbort = null;
    streaming = false;
    syncStreamingUi();
    renderMessages();
  });
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    void submitPrompt();
  });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitPrompt();
    }
  });

  function handleGlobalKeydown(e) {
    if (!visible) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      if (isOpen) closeDrawer();
      else openDrawer();
    } else if (e.key === 'Escape' && isOpen) {
      // Allow Escape inside Apollo input/drawer to minimize Apollo cleanly
      if (drawer.contains(document.activeElement)) {
        e.preventDefault();
        closeDrawer();
      }
    }
  }

  const handleResize = () => {
    if (isOpen) syncDockBounds();
  };

  window.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('resize', handleResize);
  window.addEventListener('apollo-dock-sync', handleResize);
  const handleCfgChange = () => syncStatusUi();
  window.addEventListener('apollo-config-changed', handleCfgChange);

  const unsubLang = onLangChange(() => {
    drawer.querySelector('#apollo-drawer-title').textContent = t('apolloShort');
    drawer.querySelector('.apollo-scope-line').textContent = t('apolloScopeNote');
    inputEl.placeholder = t('apolloInputPh');
    inputEl.setAttribute('aria-label', t('apolloInputPh'));
    syncStatusUi();
    
    renderMessages();
  });

  syncStatusUi();
  void initApolloVaultConfig().then(() => syncStatusUi());

  renderMessages();

  return {
    open: openDrawer,
    close: closeDrawer,
    toggle: () => (isOpen ? closeDrawer() : openDrawer()),
    openSettings: () => settingsDlg.open(),
    isOpen: () => isOpen,
    setVisible(nextVisible) {
      visible = Boolean(nextVisible);
      if (!visible) {
        document.body.classList.remove('is-apollo-open');
        closeDrawer();
      }
    },
    setContext(nextCtx) {
      context = nextCtx || {
        kind: 'library',
        label: 'Library',
        getSnapshot: () => ({ mode: 'library' }),
        onApplyAction: null
      };
      syncStatusUi();

      if (isOpen) requestAnimationFrame(syncDockBounds);
    },
    destroy() {
      clearTimeout(closeTimer);
      clearTimeout(openSyncTimer);
      detachDockObserver();
      document.body.classList.remove('is-apollo-open');
      activeAbort?.abort();
      unsubLang();
      window.removeEventListener('keydown', handleGlobalKeydown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('apollo-dock-sync', handleResize);
      window.removeEventListener('apollo-config-changed', handleCfgChange);
      settingsDlg.destroy();
      drawer.remove();
    }
  };
}
