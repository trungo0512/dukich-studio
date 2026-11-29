import React from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import { escapeHtml } from '../lib/markdown.js';
import { t } from '../lib/i18n.js';
import { THEMES } from '../lib/themes.js';
import { loadNoteDoc } from '../lib/notes.js';
import { NoteEditorApp } from './noteEditorApp.jsx';
import { createTeacherTools } from './teacherTools.js';
import { createTeacherWidgets } from './teacherWidgets.js';
import { createStemPicker } from './stemPicker.js';
import { isWhiteboardOverlayOpen, mountFooterWhiteboardControl } from './whiteboardOverlay.js';

// Session-scoped Teacher Tools annotations per Note A4 page
const SESSION_NOTE_ANNOTATIONS = new Map();

function parseHashPage() {
  const raw = window.location.hash.replace(/^#/, '');
  const num = parseInt(raw, 10);
  return Number.isNaN(num) || num < 1 ? 1 : num;
}

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

export function mountNotePresenter(rootEl, slug, { onBackToLauncher, apolloCopilot = null }) {
  let isDestroyed = false;
  let reactRoot = null;
  let ctrl = null;
  let footerMounted = false;
  let toolsOpen = false;
  let activeToolMode = 'off';
  let teacherTools = null;
  let teacherWidgets = null;
  let stemPicker = null;
  let wbFooterControl = null;
  let lastPageStoreKey = '';
  let lastMode = 'edit';
  let isPanning = false;
  let panStart = { x: 0, y: 0, left: 0, top: 0 };

  function getPageStoreKey(c = ctrl) {
    const pid = c?.pageId || 'p-1';
    return `note:${slug}:${pid}`;
  }

  function saveAnnotations(key = lastPageStoreKey) {
    if (!teacherTools || !key) return;
    const list = teacherTools.getAnnotations();
    if (list.length > 0) {
      SESSION_NOTE_ANNOTATIONS.set(key, list);
    } else {
      SESSION_NOTE_ANNOTATIONS.delete(key);
    }
  }

  function restoreAnnotations(key = getPageStoreKey()) {
    if (!teacherTools || !key) return;
    const saved = SESSION_NOTE_ANNOTATIONS.get(key) || [];
    teacherTools.setAnnotations(saved);
  }

  function setToolsOpen(isOpen) {
    toolsOpen = Boolean(isOpen);
    const slot = ctrl?.refs?.footerSlot;
    if (!slot) return;
    const menu = slot.querySelector('#note-tools-dropup-menu');
    const btn = slot.querySelector('[data-action="toggle-tools"]');
    if (menu) menu.classList.toggle('is-open', toolsOpen);
    if (btn) {
      btn.classList.toggle('is-active', toolsOpen || activeToolMode !== 'off');
      btn.setAttribute('aria-expanded', String(toolsOpen));
    }
  }

  function syncToolsUi(state) {
    const slot = ctrl?.refs?.footerSlot;
    if (!slot) return;
    const toolMode = state?.mode ?? activeToolMode;
    const count = state?.count ?? (teacherTools ? teacherTools.getCount() : 0);
    activeToolMode = toolMode;

    const triggerBtn = slot.querySelector('[data-action="toggle-tools"]');
    if (triggerBtn) {
      triggerBtn.classList.toggle('is-active', toolsOpen || toolMode !== 'off');
      const labels = {
        off: '✎ ▴',
        laser: '● Laser',
        pen: '✎ Pen',
        rect: '▢ Box',
        text: 'T Text',
        highlight: '▬ High',
        spotlight: '◎ Spot'
      };
      triggerBtn.textContent = labels[toolMode] || '✎ ▴';
    }

    const handBtn = slot.querySelector('#note-btn-hand-tool');
    if (handBtn) {
      handBtn.classList.toggle('is-active', toolMode === 'off' && !ctrl?.gridViewOpen);
    }

    slot.querySelectorAll('[data-tool-mode]').forEach((item) => {
      item.classList.toggle('is-current', item.dataset.toolMode === toolMode);
    });

    const undoBtn = slot.querySelector('[data-tool-action="undo"]');
    const clearBtn = slot.querySelector('[data-tool-action="clear"]');
    if (undoBtn) {
      undoBtn.disabled = count === 0;
      const badge = undoBtn.querySelector('.tool-count');
      if (badge) badge.textContent = count > 0 ? `(${count})` : '';
    }
    if (clearBtn) {
      clearBtn.disabled = count === 0;
    }

    const scrollArea = ctrl?.refs?.scrollArea;
    if (scrollArea) {
      const canPan =
        (ctrl?.presentZoom || 1) > 1.02 &&
        toolMode !== 'pen' &&
        toolMode !== 'rect' &&
        toolMode !== 'text';
      scrollArea.classList.toggle('can-pan', canPan);
      if (!canPan) scrollArea.classList.remove('is-panning');
    }
  }

  function toggleToolMode(targetMode) {
    const next = activeToolMode === targetMode ? 'off' : targetMode;
    activeToolMode = next;
    teacherTools?.setMode(next);
    syncToolsUi({ mode: next, count: teacherTools ? teacherTools.getCount() : 0 });
  }

  function updatePresentFooterUi(c) {
    const slot = c?.refs?.footerSlot;
    if (!slot) return;
    const total = Math.max(1, c.totalPages || 1);
    const cur = (c.activePageIdx || 0) + 1;

    const inp = slot.querySelector('#note-page-input');
    const tot = slot.querySelector('#note-total-pages');
    const scr = slot.querySelector('#note-scrubber');
    const titleEl = slot.querySelector('#note-present-title');
    const zoomLbl = slot.querySelector('#note-btn-zoom-label');
    const prevBtn = slot.querySelector('#note-btn-prev-page');
    const nextBtn = slot.querySelector('#note-btn-next-page');
    const gridViewBtn = slot.querySelector('#note-btn-gridview');
    const gridBtn = slot.querySelector('[data-action="toggle-grid"]');

    if (inp) {
      inp.value = String(cur);
      inp.max = String(total);
    }
    if (tot) tot.textContent = String(total);
    if (scr) {
      scr.max = String(total);
      scr.value = String(cur);
    }
    if (titleEl) {
      titleEl.textContent = c.title || slug;
      titleEl.title = c.title || slug;
    }
    if (zoomLbl) zoomLbl.textContent = `${Math.round((c.presentZoom || 1) * 100)}%`;
    if (prevBtn) {
      prevBtn.disabled = cur <= 1;
      prevBtn.style.opacity = cur <= 1 ? '0.4' : '1';
    }
    if (nextBtn) {
      nextBtn.disabled = cur >= total;
      nextBtn.style.opacity = cur >= total ? '0.4' : '1';
    }
    if (gridViewBtn) gridViewBtn.classList.toggle('is-active', Boolean(c.gridViewOpen));
    if (gridBtn) gridBtn.classList.toggle('is-active', Boolean(c.gridOn));
    slot.querySelectorAll('[data-theme]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.theme === c.activeTheme);
    });
    syncToolsUi({ mode: activeToolMode, count: teacherTools ? teacherTools.getCount() : 0 });
  }

  function mountPresentFooterOnce(c) {
    if (footerMounted || !c?.refs?.footerSlot || !c?.refs?.stageEl || !c?.refs?.pagesWrap) return;
    footerMounted = true;
    const slot = c.refs.footerSlot;

    slot.innerHTML = `
      <footer class="slide-footer pdf-footer note-present-footer">
        <div class="footer-left pdf-footer-left">
          <a class="back-decks-btn pdf-back-btn" href="./" data-action="back-decks" title="${escapeHtml(t('backDecksTitle'))}">${escapeHtml(t('backDecks'))}</a>
          <button type="button" class="foot-pill note-edit-pill" data-action="back-to-edit" title="${escapeHtml(t('noteEditMode'))} (E)">✎ ${escapeHtml(t('noteEditMode'))}</button>
          <div class="pdf-page-jump">
            <input type="number" class="pdf-page-input" id="note-page-input" min="1" value="1" aria-label="Current Page">
            <span class="pdf-page-total">/ <span id="note-total-pages">1</span></span>
          </div>
          <span class="footer-chapter pdf-book-title" id="note-present-title"></span>
          <span class="foot-sep" aria-hidden="true"></span>
          <div class="footer-decor-group" role="group" aria-label="Theme and Grid">
            <div class="theme-swatch-row">
              ${THEMES.map(
                (th) => `
                <button
                  type="button"
                  class="theme-swatch-btn ${c.activeTheme === th.id ? 'is-active' : ''}"
                  data-theme="${th.id}"
                  style="--sw-accent: ${th.accent}; --sw-paper: ${th.paper};"
                  title="${escapeHtml(th.label)}"
                  aria-label="${escapeHtml(th.label)}"
                ></button>`
              ).join('')}
            </div>
            <button type="button" class="foot-pill ${c.gridOn ? 'is-active' : ''}" data-action="toggle-grid" title="Grid Background (G)">G</button>
          </div>
        </div>

        <div class="pdf-scrubber-wrap">
          <input type="range" class="pdf-scrubber" id="note-scrubber" min="1" max="1" value="1" aria-label="Page Scrubber">
        </div>

        <div class="footer-right pdf-footer-right">
          <button type="button" class="foot-pill is-active" data-action="hand-tool" id="note-btn-hand-tool" title="${escapeHtml(t('handToolTitle'))}">✋</button>
          <button type="button" class="foot-pill" data-action="toggle-gridview" id="note-btn-gridview" title="${escapeHtml(t('gridViewTitle'))}">⊞</button>
          <span class="foot-sep" aria-hidden="true"></span>
          <button type="button" class="foot-pill" data-action="zoom-out" title="${escapeHtml(t('zoomOutTitle'))}">−</button>
          <button type="button" class="foot-pill pdf-zoom-label" data-action="zoom-reset" id="note-btn-zoom-label" title="${escapeHtml(t('zoomResetTitle'))}">100%</button>
          <button type="button" class="foot-pill" data-action="zoom-in" title="${escapeHtml(t('zoomInTitle'))}">+</button>
          <span class="foot-sep" aria-hidden="true"></span>
          <div class="dropup-wrap tools-dropup-wrap">
            <button type="button" class="foot-pill" data-action="toggle-tools" aria-haspopup="menu" aria-expanded="false" title="Teacher Tools (L / P / R / S)">✎ ▴</button>
            <div class="dropup-menu tools-dropup-menu" id="note-tools-dropup-menu" role="menu" aria-label="Teacher Tools">
              <div class="dropup-head">
                <span>TEACHER TOOLS</span>
                <span class="tools-accent-dot"></span>
              </div>
              <div class="dropup-list">
                <button type="button" class="dropup-item tool-item" data-tool-mode="laser" role="menuitem">
                  <span class="dropup-num">●</span><span class="dropup-text"><span class="dropup-title">Laser Pointer</span></span><span class="tool-kbd">L</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-mode="pen" role="menuitem">
                  <span class="dropup-num">✎</span><span class="dropup-text"><span class="dropup-title">Pen Draw</span></span><span class="tool-kbd">P</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-mode="rect" role="menuitem">
                  <span class="dropup-num">▢</span><span class="dropup-text"><span class="dropup-title">Rectangle Box</span></span><span class="tool-kbd">R</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-mode="text" role="menuitem">
                  <span class="dropup-num">T</span><span class="dropup-text"><span class="dropup-title">Text Note</span></span><span class="tool-kbd">T</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-mode="highlight" role="menuitem">
                  <span class="dropup-num">▬</span><span class="dropup-text"><span class="dropup-title">Highlighter</span></span><span class="tool-kbd">H</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-mode="spotlight" role="menuitem">
                  <span class="dropup-num">◎</span><span class="dropup-text"><span class="dropup-title">Spotlight</span></span><span class="tool-kbd">S</span>
                </button>
                <div class="tool-divider" aria-hidden="true"></div>
                <button type="button" class="dropup-item tool-item" data-widget-action="note" role="menuitem">
                  <span class="dropup-num">▤</span><span class="dropup-text"><span class="dropup-title">Note Box</span></span><span class="tool-kbd">N</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-widget-action="stem" role="menuitem">
                  <span class="dropup-num">∑</span><span class="dropup-text"><span class="dropup-title">STEM Symbols</span></span><span class="tool-kbd">K</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-widget-action="timer" role="menuitem">
                  <span class="dropup-num">◷</span><span class="dropup-text"><span class="dropup-title">Mini Timer</span></span><span class="tool-kbd">M</span>
                </button>
                <div class="tool-divider" aria-hidden="true"></div>
                <button type="button" class="dropup-item tool-item" data-tool-action="undo" role="menuitem" disabled>
                  <span class="dropup-num">↶</span><span class="dropup-text"><span class="dropup-title">Undo <span class="tool-count"></span></span></span><span class="tool-kbd">Ctrl+Z</span>
                </button>
                <button type="button" class="dropup-item tool-item" data-tool-action="clear" role="menuitem" disabled>
                  <span class="dropup-num">✕</span><span class="dropup-text"><span class="dropup-title">Clear Page</span></span><span class="tool-kbd">C</span>
                </button>
              </div>
            </div>
          </div>
          <div id="note-wb-footer-mount"></div>
          <button type="button" class="foot-pill" data-action="prev" id="note-btn-prev-page" title="Previous Page (←)">←</button>
          <button type="button" class="foot-pill" data-action="next" id="note-btn-next-page" title="Next Page (→)">→</button>
          <button type="button" class="foot-pill" data-action="toggle-fs" title="${escapeHtml(t('fullscreenTitle'))}">⛶</button>
        </div>
      </footer>
    `;

    const stageEl = c.refs.stageEl;
    const pagesWrap = c.refs.pagesWrap;
    const scrollArea = c.refs.scrollArea;

    teacherTools = createTeacherTools(stageEl, {
      drawTargetEl: pagesWrap,
      freehandHighlight: true,
      initialMode: activeToolMode,
      onStateChange: (state) => {
        syncToolsUi(state);
        saveAnnotations(getPageStoreKey());
      }
    });

    stemPicker = createStemPicker(stageEl, {
      showFormulaColor: false,
      onInsertSymbol: (sym) => teacherTools?.insertTextAtEditorOrStage(sym),
      onInsertFormula: (latex) => teacherTools?.insertFormulaAnnotation(latex),
      onVisibilityChange: (open) => {
        slot.querySelector('[data-widget-action="stem"]')?.classList.toggle('is-current', open);
      }
    });

    teacherWidgets = createTeacherWidgets(stageEl, {
      scopeKey: getPageStoreKey(),
      onOpenStemPicker: (opts) => stemPicker?.open(opts),
      onWidgetStateChange: ({ noteOpen, timerOpen }) => {
        slot.querySelector('[data-widget-action="note"]')?.classList.toggle('is-current', noteOpen);
        slot.querySelector('[data-widget-action="timer"]')?.classList.toggle('is-current', timerOpen);
      }
    });

    wbFooterControl = mountFooterWhiteboardControl(slot.querySelector('#note-wb-footer-mount'), {
      onBeforeOpen: () => setToolsOpen(false),
      onThemeSync: (nextTheme) => {
        ctrl?.setTheme(nextTheme);
        teacherTools?.redraw();
        teacherWidgets?.refreshTheme();
      }
    });

    // Bind footer controls
    slot.querySelector('[data-action="back-decks"]')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      onBackToLauncher();
    });

    slot.querySelector('[data-action="back-to-edit"]')?.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      ctrl?.setMode('edit');
    });

    slot.querySelector('#note-btn-prev-page')?.addEventListener('click', () => {
      ctrl?.goToPage((ctrl.activePageIdx || 0));
    });
    slot.querySelector('#note-btn-next-page')?.addEventListener('click', () => {
      ctrl?.goToPage((ctrl.activePageIdx || 0) + 2);
    });

    const pageInput = slot.querySelector('#note-page-input');
    pageInput?.addEventListener('change', () => {
      const n = parseInt(pageInput.value, 10);
      if (!Number.isNaN(n)) ctrl?.goToPage(n);
    });

    const scrubber = slot.querySelector('#note-scrubber');
    scrubber?.addEventListener('input', () => {
      if (pageInput) pageInput.value = scrubber.value;
    });
    scrubber?.addEventListener('change', () => {
      const n = parseInt(scrubber.value, 10);
      if (!Number.isNaN(n)) ctrl?.goToPage(n);
    });

    slot.querySelector('[data-action="hand-tool"]')?.addEventListener('click', () => {
      ctrl?.setGridViewOpen(false);
      setToolsOpen(false);
      activeToolMode = 'off';
      teacherTools?.setMode('off');
      syncToolsUi({ mode: 'off', count: teacherTools ? teacherTools.getCount() : 0 });
    });

    slot.querySelector('[data-action="toggle-gridview"]')?.addEventListener('click', () => {
      ctrl?.setGridViewOpen(!ctrl.gridViewOpen);
    });

    slot.querySelector('[data-action="zoom-out"]')?.addEventListener('click', () => ctrl?.setZoom((ctrl.presentZoom || 1) - 0.2));
    slot.querySelector('[data-action="zoom-in"]')?.addEventListener('click', () => ctrl?.setZoom((ctrl.presentZoom || 1) + 0.2));
    slot.querySelector('[data-action="zoom-reset"]')?.addEventListener('click', () => ctrl?.setZoom(1.0));

    slot.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctrl?.setTheme(btn.dataset.theme);
        teacherTools?.redraw();
        teacherWidgets?.refreshTheme();
      });
    });

    slot.querySelector('[data-action="toggle-grid"]')?.addEventListener('click', () => {
      ctrl?.toggleGrid();
    });

    slot.querySelector('[data-action="toggle-tools"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setToolsOpen(!toolsOpen);
    });

    slot.querySelectorAll('[data-tool-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleToolMode(btn.dataset.toolMode);
        setToolsOpen(false);
      });
    });

    slot.querySelector('[data-widget-action="note"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      teacherWidgets?.toggleNoteBox();
      setToolsOpen(false);
    });
    slot.querySelector('[data-widget-action="stem"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stemPicker?.toggle();
      setToolsOpen(false);
    });
    slot.querySelector('[data-widget-action="timer"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      teacherWidgets?.toggleTimer();
      setToolsOpen(false);
    });

    slot.querySelector('[data-tool-action="undo"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      teacherTools?.undo();
    });
    slot.querySelector('[data-tool-action="clear"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      teacherTools?.clear();
    });

    slot.querySelector('[data-action="toggle-fs"]')?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    // Zoom & Drag-to-pan in Present Mode
    scrollArea?.addEventListener(
      'wheel',
      (e) => {
        if (ctrl?.mode !== 'present') return;
        if (!e.ctrlKey && !e.metaKey) return;
        if (activeToolMode === 'pen' || activeToolMode === 'rect' || activeToolMode === 'text') return;
        e.preventDefault();
        if (ctrl.gridViewOpen) return;
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        ctrl.setZoom((ctrl.presentZoom || 1) + delta);
      },
      { passive: false }
    );

    scrollArea?.addEventListener('mousedown', (e) => {
      if (ctrl?.mode !== 'present' || e.button !== 0) return;
      if (e.target?.closest?.('.teacher-text-node, .teacher-text-input, .teacher-widgets-layer')) return;
      if (teacherTools?.isPointOnDraggable?.(e)) return;
      if ((ctrl.presentZoom || 1) <= 1.02) return;
      if (['pen', 'rect', 'text', 'highlight'].includes(activeToolMode)) return;
      isPanning = true;
      scrollArea.classList.add('is-panning');
      panStart = { x: e.clientX, y: e.clientY, left: scrollArea.scrollLeft, top: scrollArea.scrollTop };
    });

    window.addEventListener('mousemove', handlePanMove);
    window.addEventListener('mouseup', handlePanUp);
  }

  function handlePanMove(e) {
    if (!isPanning || !ctrl?.refs?.scrollArea) return;
    ctrl.refs.scrollArea.scrollLeft = panStart.left - (e.clientX - panStart.x);
    ctrl.refs.scrollArea.scrollTop = panStart.top - (e.clientY - panStart.y);
  }

  function handlePanUp() {
    if (!isPanning) return;
    isPanning = false;
    ctrl?.refs?.scrollArea?.classList.remove('is-panning');
  }

  function handleDocumentClick(e) {
    if (!toolsOpen || !ctrl?.refs?.footerSlot) return;
    const wrap = ctrl.refs.footerSlot.querySelector('.tools-dropup-wrap');
    if (wrap && !wrap.contains(e.target)) {
      setToolsOpen(false);
    }
  }

  function handleKeydown(e) {
    if (!ctrl || ctrl.mode !== 'present') return;
    if (isWhiteboardOverlayOpen()) return;
    if (isEditableTarget(e.target)) return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z') {
      if (teacherTools && teacherTools.undo()) {
        e.preventDefault();
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
        e.preventDefault();
        ctrl.goToPage((ctrl.activePageIdx || 0) + 2);
        break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        ctrl.goToPage(ctrl.activePageIdx || 0);
        break;
      case 'Home':
        e.preventDefault();
        ctrl.goToPage(1);
        break;
      case 'End':
        e.preventDefault();
        ctrl.goToPage(ctrl.totalPages || 1);
        break;
      case 'e':
      case 'E':
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        ctrl.setMode('edit');
        break;
      case '+':
      case '=':
        e.preventDefault();
        ctrl.setZoom((ctrl.presentZoom || 1) + 0.2);
        break;
      case '-':
      case '_':
        e.preventDefault();
        ctrl.setZoom((ctrl.presentZoom || 1) - 0.2);
        break;
      case '0':
        e.preventDefault();
        ctrl.setZoom(1.0);
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
        break;
      case 'g':
      case 'G':
        e.preventDefault();
        ctrl.toggleGrid();
        break;
      case 'v':
      case 'V':
        e.preventDefault();
        setToolsOpen(false);
        activeToolMode = 'off';
        teacherTools?.setMode('off');
        syncToolsUi({ mode: 'off', count: teacherTools ? teacherTools.getCount() : 0 });
        break;
      case 'l':
      case 'L':
        e.preventDefault();
        toggleToolMode('laser');
        break;
      case 'p':
      case 'P':
        e.preventDefault();
        toggleToolMode('pen');
        break;
      case 'r':
      case 'R':
        e.preventDefault();
        toggleToolMode('rect');
        break;
      case 't':
      case 'T':
        e.preventDefault();
        toggleToolMode('text');
        break;
      case 'h':
      case 'H':
        e.preventDefault();
        toggleToolMode('highlight');
        break;
      case 's':
      case 'S':
        e.preventDefault();
        toggleToolMode('spotlight');
        break;
      case 'n':
      case 'N':
        e.preventDefault();
        teacherWidgets?.toggleNoteBox();
        break;
      case 'k':
      case 'K':
        e.preventDefault();
        stemPicker?.toggle();
        break;
      case 'm':
      case 'M':
        e.preventDefault();
        teacherWidgets?.toggleTimer();
        break;
      case 'c':
      case 'C':
        if (teacherTools && teacherTools.getCount() > 0) {
          e.preventDefault();
          teacherTools.clear();
        }
        break;
      case 'Escape':
        if (stemPicker?.isOpen()) {
          e.preventDefault();
          stemPicker.close();
        } else if (ctrl.gridViewOpen) {
          e.preventDefault();
          ctrl.setGridViewOpen(false);
        } else if (toolsOpen) {
          e.preventDefault();
          setToolsOpen(false);
        } else if (activeToolMode !== 'off') {
          e.preventDefault();
          toggleToolMode(activeToolMode);
        } else if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          e.preventDefault();
          ctrl.setMode('edit');
        }
        break;
      default:
        break;
    }
  }

  window.addEventListener('keydown', handleKeydown);
  document.addEventListener('click', handleDocumentClick);

  loadNoteDoc(slug)
    .then(({ meta, doc }) => {
      if (isDestroyed) return;
      reactRoot = createRoot(rootEl);
      reactRoot.render(
        React.createElement(NoteEditorApp, {
          slug,
          initialMeta: meta,
          initialDoc: doc,
          initialMode: 'edit',
          initialPage: parseHashPage(),
          onBackToLauncher,
          apolloCopilot,
          onControllerBind: (nextCtrl) => {
            if (isDestroyed) return;
            const prevMode = lastMode;
            const nextKey = getPageStoreKey(nextCtrl);
            const pageChanged = Boolean(lastPageStoreKey) && nextKey !== lastPageStoreKey;
            const modeChanged = nextCtrl.mode !== prevMode;

            if (pageChanged && prevMode === 'present') {
              saveAnnotations(lastPageStoreKey);
              teacherWidgets?.closeTimer();
            }

            ctrl = nextCtrl;
            mountPresentFooterOnce(nextCtrl);

            if (modeChanged && nextCtrl.mode === 'edit') {
              saveAnnotations(lastPageStoreKey);
              activeToolMode = 'off';
              teacherTools?.setMode('off');
              setToolsOpen(false);
              stemPicker?.close();
              teacherWidgets?.closeTimer();
            } else if (modeChanged && nextCtrl.mode === 'present') {
              restoreAnnotations(nextKey);
              teacherWidgets?.setScope(nextKey);
              requestAnimationFrame(() => teacherTools?.redraw());
              setTimeout(() => teacherTools?.redraw(), 180);
            } else if (pageChanged && nextCtrl.mode === 'present') {
              restoreAnnotations(nextKey);
              teacherWidgets?.setScope(nextKey);
              requestAnimationFrame(() => teacherTools?.redraw());
            } else if (nextCtrl.mode === 'present') {
              requestAnimationFrame(() => teacherTools?.redraw());
            }

            lastPageStoreKey = nextKey;
            lastMode = nextCtrl.mode;
            updatePresentFooterUi(nextCtrl);
          }
        })
      );
    })
    .catch(() => {
      if (!isDestroyed) onBackToLauncher();
    });

  return function unmountNotePresenter() {
    saveAnnotations(lastPageStoreKey);
    isDestroyed = true;
    teacherTools?.destroy();
    teacherTools = null;
    teacherWidgets?.destroy();
    teacherWidgets = null;
    stemPicker?.destroy();
    stemPicker = null;
    wbFooterControl?.destroy();
    wbFooterControl = null;
    if (reactRoot) {
      reactRoot.unmount();
      reactRoot = null;
    }
    window.removeEventListener('mousemove', handlePanMove);
    window.removeEventListener('mouseup', handlePanUp);
    window.removeEventListener('keydown', handleKeydown);
    document.removeEventListener('click', handleDocumentClick);
  };
}
