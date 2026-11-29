import { escapeHtml, stripMarkup } from '../lib/markdown.js';
import { registerRuntimeDeckImage, resolveDeckImage } from '../lib/decks.js';
import { onLangChange, t } from '../lib/i18n.js';
import { createCanvasEditor, createDefaultCanvasElement } from './canvasEditor.js';

const CONTENT_TEMPLATES = [
  {
    type: 'cover',
    badge: 'COVER',
    nameKey: 'seTplCover',
    searchTags: 'cover title trang bia',
    create: (deck) => ({
      type: 'cover',
      kicker: 'Kicker here',
      title: deck.title || 'This is the *title*',
      subtitle: 'This is the cover subtitle describing the main focus of the deck.',
      meta: [
        { label: 'TOPIC', value: 'Core Lesson' },
        { label: 'FORMAT', value: '16:9 Slide Deck' }
      ]
    })
  },
  {
    type: 'toc',
    badge: 'TOC',
    nameKey: 'seTplToc',
    searchTags: 'toc contents muc luc outline',
    create: () => ({
      type: 'toc',
      kicker: 'Table of Contents',
      title: 'Lesson *Overview*',
      subtitle: 'Click any section below to jump directly to that slide.'
    })
  },
  {
    type: 'editorial',
    badge: 'EDIT',
    nameKey: 'seTplEditorial',
    searchTags: 'editorial text ly thuyet note body',
    create: () => ({
      type: 'editorial',
      kicker: 'Kicker here',
      chapterNum: '',
      watermarkIcon: 'bulb',
      title: 'This is the *title*',
      body: [
        'This is the content body. You can write **bold text**, *italic accent*, or ==highlighted phrases== directly in the left panel.'
      ],
      noteLabel: 'KEY TAKEAWAY',
      note: '',
      tags: []
    })
  },
  {
    type: 'split',
    badge: 'SPLIT',
    nameKey: 'seTplSplit',
    searchTags: 'split media image anh chu mac window',
    create: () => ({
      type: 'split',
      kicker: 'Kicker here',
      title: 'This is the *title*',
      body: ['This is the content body paired with a visual frame on the side.'],
      image: '',
      imageTitle: 'Preview',
      imageFit: 'cover',
      reverse: false,
      caption: ''
    })
  },
  {
    type: 'grid',
    badge: 'GRID',
    nameKey: 'seTplGrid',
    searchTags: 'grid cards luoi the columns',
    create: () => ({
      type: 'grid',
      kicker: 'Kicker here',
      title: 'This is the *title*',
      columns: 2,
      items: [
        { icon: 'bulb', title: 'Card 01 title', body: 'This is the content body for the first card.' },
        { icon: 'target', title: 'Card 02 title', body: 'This is the content body for the second card.' }
      ]
    })
  },
  {
    type: 'compare',
    badge: 'VS',
    nameKey: 'seTplCompare',
    searchTags: 'compare vs comparison so sanh do dont pros cons two column',
    create: () => ({
      type: 'compare',
      kicker: 'COMPARISON',
      title: 'Option A vs. *Option B*',
      subtitle: '',
      leftBadge: 'AVOID',
      leftTitle: 'Common Approach',
      leftItems: ['First point to contrast here.', 'Second point to contrast here.'],
      rightBadge: 'BETTER',
      rightTitle: 'Recommended Approach',
      rightItems: ['Stronger, clearer alternative here.', 'Practical example or takeaway here.'],
      footnote: ''
    })
  },
  {
    type: 'steps',
    badge: 'STEPS',
    nameKey: 'seTplSteps',
    searchTags: 'steps process timeline quy trinh cac buoc workflow',
    create: () => ({
      type: 'steps',
      kicker: 'FRAMEWORK',
      title: 'Three Steps to *Master It*',
      subtitle: '',
      steps: [
        { title: 'Step One', body: 'Identify the core idea and set the context.' },
        { title: 'Step Two', body: 'Apply the rule with a clear example.' },
        { title: 'Step Three', body: 'Review and refine for natural delivery.' }
      ],
      footnote: ''
    })
  },
  {
    type: 'stats',
    badge: 'STATS',
    nameKey: 'seTplStats',
    searchTags: 'stats numbers metrics kpi so lieu data key figures',
    create: () => ({
      type: 'stats',
      kicker: 'KEY METRICS',
      title: 'Numbers That *Matter*',
      subtitle: '',
      items: [
        { value: '40m', label: 'Time Limit', desc: 'Recommended pacing for full response.' },
        { value: '250+', label: 'Word Target', desc: 'Minimum length for complete coverage.' },
        { value: '4', label: 'Core Criteria', desc: 'Task, Coherence, Lexical, Grammar.' }
      ],
      footnote: ''
    })
  },
  {
    type: 'quote',
    badge: 'QUOTE',
    nameKey: 'seTplQuote',
    searchTags: 'quote trich dan insight statement',
    create: () => ({
      type: 'quote',
      chapter: 'Kicker here',
      quote: 'This is the *featured quote* or key insight for the slide.',
      author: 'Author Name',
      role: ''
    })
  },
  {
    type: 'closing',
    badge: 'END',
    nameKey: 'seTplClosing',
    searchTags: 'closing summary tong ket points cta',
    create: () => ({
      type: 'closing',
      kicker: 'Kicker here',
      title: 'This is the *summary title*',
      summary: 'This is the closing summary wrapping up the main points.',
      points: [
        'First key takeaway point goes here.',
        'Second key takeaway point goes here.'
      ]
    })
  }
];

const EDITABLE_TYPES = new Set([...CONTENT_TEMPLATES.map((tpl) => tpl.type), 'canvas']);

const ICON_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'bulb', label: '💡 Bulb' },
  { value: 'book', label: '📖 Book' },
  { value: 'pen', label: '✎ Pen' },
  { value: 'eye', label: '👁 Eye' },
  { value: 'mic', label: '🎙 Mic' },
  { value: 'sprout', label: '🌱 Sprout' },
  { value: 'layers', label: '❖ Layers' },
  { value: 'clock', label: '◷ Clock' },
  { value: 'target', label: '◎ Target' },
  { value: 'spark', label: '✦ Spark' }
];

const SVG_ICONS = {
  undo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6.5h6a3.5 3.5 0 1 1 0 7H8"/><path d="M6 4 3.5 6.5 6 9"/></svg>',
  redo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 6.5h-6a3.5 3.5 0 1 0 0 7H8"/><path d="M10 4l2.5 2.5L10 9"/></svg>',
  settings: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M2.5 4.2h3.3M9.2 4.2h4.3M2.5 8h6.9M12.6 8h.9M2.5 11.8h1.9M7.6 11.8h5.9"/><circle cx="7.5" cy="4.2" r="1.6"/><circle cx="11" cy="8" r="1.6"/><circle cx="6" cy="11.8" r="1.6"/></svg>',
  close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7.2" cy="7.2" r="4.4"/><path d="M10.5 10.5L13.5 13.5"/></svg>',
  arrowLeft: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8 10 12.5"/></svg>',
  arrowRight: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5"/></svg>',
  trash: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.2 4.5V3.2h3.6v1.3M5 4.5l.6 8.3h4.8L11 4.5"/></svg>'
};

function renderTemplateThumb(type) {
  switch (type) {
    case 'cover':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="38" y="12" width="36" height="5" rx="2.5" class="fe-w-accent-fill"/>
        <rect x="20" y="23" width="72" height="6" rx="2.5" class="fe-w-ink"/>
        <rect x="30" y="33" width="52" height="5" rx="2.5" class="fe-w-ink"/>
        <rect x="28" y="43" width="56" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="26" y="53" width="24" height="6" rx="2" class="fe-w-box"/>
        <rect x="62" y="53" width="24" height="6" rx="2" class="fe-w-box"/>
      </svg>`;
    case 'toc':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="14" y="11" width="36" height="5" rx="2" class="fe-w-ink"/>
        <rect x="14" y="23" width="12" height="9" rx="2" class="fe-w-tint"/>
        <rect x="31" y="25" width="66" height="4" rx="2" class="fe-w-box"/>
        <rect x="14" y="36" width="12" height="9" rx="2" class="fe-w-tint"/>
        <rect x="31" y="38" width="56" height="4" rx="2" class="fe-w-box"/>
        <rect x="14" y="49" width="12" height="9" rx="2" class="fe-w-tint"/>
        <rect x="31" y="51" width="62" height="4" rx="2" class="fe-w-box"/>
      </svg>`;
    case 'editorial':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="14" y="10" width="22" height="3.5" rx="1.7" class="fe-w-accent-fill"/>
        <rect x="14" y="17" width="64" height="5" rx="2" class="fe-w-ink"/>
        <rect x="14" y="27" width="84" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="14" y="33" width="76" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="14" y="39" width="58" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="14" y="48" width="84" height="12" rx="3" class="fe-w-tint"/>
      </svg>`;
    case 'split':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="12" y="14" width="20" height="3.5" rx="1.7" class="fe-w-accent-fill"/>
        <rect x="12" y="22" width="36" height="5" rx="2" class="fe-w-ink"/>
        <rect x="12" y="32" width="38" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="12" y="38" width="34" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="12" y="44" width="28" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="57" y="13" width="43" height="42" rx="4" class="fe-w-box"/>
        <path d="M62 46l10-12 8 9 6-6 9 9" class="fe-w-stroke" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="88" cy="24" r="3.2" class="fe-w-accent-fill"/>
      </svg>`;
    case 'grid':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="34" y="10" width="44" height="5" rx="2" class="fe-w-ink"/>
        <rect x="14" y="22" width="25" height="34" rx="3.5" class="fe-w-box"/>
        <rect x="43.5" y="22" width="25" height="34" rx="3.5" class="fe-w-box"/>
        <rect x="73" y="22" width="25" height="34" rx="3.5" class="fe-w-tint"/>
      </svg>`;
    case 'compare':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="32" y="10" width="48" height="4.5" rx="2" class="fe-w-ink"/>
        <rect x="14" y="20" width="39" height="38" rx="4" class="fe-w-box"/>
        <rect x="19" y="25" width="16" height="4" rx="2" class="fe-w-muted"/>
        <rect x="19" y="34" width="28" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="19" y="40" width="24" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="59" y="20" width="39" height="38" rx="4" class="fe-w-tint"/>
        <rect x="64" y="25" width="16" height="4" rx="2" class="fe-w-accent-fill"/>
        <rect x="64" y="34" width="28" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="64" y="40" width="24" height="3" rx="1.5" class="fe-w-ink"/>
      </svg>`;
    case 'steps':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="28" y="10" width="56" height="4.5" rx="2" class="fe-w-ink"/>
        <path d="M29 29h54" class="fe-w-stroke" stroke-width="1.2"/>
        <rect x="14" y="22" width="25" height="36" rx="4" class="fe-w-box"/>
        <circle cx="24" cy="29" r="3" class="fe-w-accent-fill"/>
        <rect x="19" y="37" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="19" y="43" width="13" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="43.5" y="22" width="25" height="36" rx="4" class="fe-w-box"/>
        <circle cx="53.5" cy="29" r="3" class="fe-w-accent-fill"/>
        <rect x="48.5" y="37" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="48.5" y="43" width="13" height="3" rx="1.5" class="fe-w-muted"/>
        <rect x="73" y="22" width="25" height="36" rx="4" class="fe-w-tint"/>
        <circle cx="83" cy="29" r="3" class="fe-w-accent-fill"/>
        <rect x="78" y="37" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="78" y="43" width="13" height="3" rx="1.5" class="fe-w-muted"/>
      </svg>`;
    case 'stats':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="30" y="10" width="52" height="4.5" rx="2" class="fe-w-ink"/>
        <rect x="14" y="22" width="25" height="36" rx="4" class="fe-w-box"/>
        <rect x="19" y="28" width="15" height="9" rx="2" class="fe-w-accent-fill"/>
        <rect x="19" y="42" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="19" y="48" width="12" height="2.5" rx="1.2" class="fe-w-muted"/>
        <rect x="43.5" y="22" width="25" height="36" rx="4" class="fe-w-tint"/>
        <rect x="48.5" y="28" width="15" height="9" rx="2" class="fe-w-accent-fill"/>
        <rect x="48.5" y="42" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="48.5" y="48" width="12" height="2.5" rx="1.2" class="fe-w-muted"/>
        <rect x="73" y="22" width="25" height="36" rx="4" class="fe-w-box"/>
        <rect x="78" y="28" width="15" height="9" rx="2" class="fe-w-accent-fill"/>
        <rect x="78" y="42" width="15" height="3" rx="1.5" class="fe-w-ink"/>
        <rect x="78" y="48" width="12" height="2.5" rx="1.2" class="fe-w-muted"/>
      </svg>`;
    case 'quote':
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <circle cx="51" cy="18" r="2.8" class="fe-w-accent-fill"/>
        <circle cx="60" cy="18" r="2.8" class="fe-w-accent-fill"/>
        <rect x="18" y="28" width="76" height="5" rx="2" class="fe-w-ink"/>
        <rect x="26" y="37" width="60" height="5" rx="2" class="fe-w-ink"/>
        <rect x="42" y="50" width="28" height="3.5" rx="1.7" class="fe-w-muted"/>
      </svg>`;
    case 'closing':
    default:
      return `<svg class="fe-tpl-svg" viewBox="0 0 112 68" fill="none">
        <rect x="26" y="10" width="60" height="5" rx="2" class="fe-w-ink"/>
        <circle cx="23" cy="25" r="2.5" class="fe-w-accent-fill"/>
        <rect x="30" y="23" width="60" height="3.5" rx="1.7" class="fe-w-box"/>
        <circle cx="23" cy="34" r="2.5" class="fe-w-accent-fill"/>
        <rect x="30" y="32" width="54" height="3.5" rx="1.7" class="fe-w-box"/>
        <circle cx="23" cy="43" r="2.5" class="fe-w-accent-fill"/>
        <rect x="30" y="41" width="48" height="3.5" rx="1.7" class="fe-w-box"/>
        <rect x="38" y="52" width="36" height="7" rx="3.5" class="fe-w-tint"/>
      </svg>`;
  }
}

function deepClone(val) {
  return JSON.parse(JSON.stringify(val));
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function normalizeParagraphs(body) {
  if (Array.isArray(body)) return body.length > 0 ? body : [''];
  if (typeof body === 'string' && body.length > 0) return [body];
  return [''];
}

function normalizeTagsToText(tags) {
  if (!Array.isArray(tags)) return '';
  return tags
    .map((tag) => (typeof tag === 'string' ? tag : tag?.label || ''))
    .filter(Boolean)
    .join(', ');
}

function parseTextToTags(raw) {
  return String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createSlideEditor({
  deck,
  getCurrentIndex,
  onSelectSlide,
  onLivePatch,
  getStageEl,
  onOpenChange
}) {
  let isOpen = false;
  let activeTab = 'edit'; // 'edit' | 'add'
  let pendingInsertIdx = null;
  let templateQuery = '';
  let deckMetaOpen = false;
  let selectedCanvasElId = null;

  const canvasEditor = createCanvasEditor({
    getStageEl,
    getSlide: () => deck.slides[getCurrentIndex() - 1],
    isOpen: () => isOpen,
    getSelectedId: () => selectedCanvasElId,
    onSelect: (id) => {
      if (selectedCanvasElId !== id) {
        selectedCanvasElId = id;
        if (activeTab === 'edit') renderInspectorBody();
      }
      canvasEditor.syncOverlay();
    },
    onMutate: () => {
      recordMutation();
      if (activeTab === 'edit') renderInspectorBody();
      canvasEditor.syncOverlay();
    },
    onDropNewElement: (kind, dropPos) => {
      addCanvasElement(kind, dropPos);
    },
    onDropImageFile: (file, dropPos) => {
      uploadImageFile(file, (filename) => {
        addCanvasElement('image', dropPos, { image: filename });
      });
    },
    onRequestEditFocus: (id) => {
      selectedCanvasElId = id;
      if (activeTab !== 'edit') {
        activeTab = 'edit';
        renderDock();
      } else {
        renderInspectorBody();
      }
      requestAnimationFrame(() => {
        const inp = hostEl.querySelector('[data-fe-cv-focus-content]');
        if (inp) {
          inp.focus();
          inp.select?.();
        }
      });
    }
  });

  function createBlankCanvasSlide() {
    return {
      type: 'canvas',
      kicker: 'CANVAS',
      title: 'Blank Canvas',
      elements: []
    };
  }

  function addCanvasElement(kind, dropPos = null, extraProps = null) {
    const slide = deck.slides[getCurrentIndex() - 1];
    if (!slide || slide.type !== 'canvas') return;
    if (!Array.isArray(slide.elements)) slide.elements = [];
    const el = createDefaultCanvasElement(kind, dropPos);
    if (extraProps && typeof extraProps === 'object') {
      Object.assign(el, extraProps);
    }
    slide.elements.push(el);
    selectedCanvasElId = el.id;
    activeTab = 'edit';
    recordMutation();
    renderDock();
  }

  let isDirty = false;
  let isSaving = false;
  let saveState = 'saved'; // 'saved' | 'unsaved' | 'saving' | 'error' | 'synced'
  let externalUpdateData = null;
  let toastTimer = null;

  // 50-step Undo / Redo history stack
  const MAX_HISTORY = 50;
  const undoStack = [takeSnapshot()];
  const redoStack = [];
  let lastTypingKey = '';
  let lastTypingTs = 0;

  // Track active input inside inspector for 1-click formatting bar (B, I, HL)
  let activeFieldEl = null;

  // Drag reorder state for Grid cards
  let draggedCardIdx = null;

  const hostEl = document.createElement('div');
  hostEl.className = 'fe-studio-root';
  hostEl.hidden = true;
  document.body.appendChild(hostEl);

  function syncDockBounds() {
    if (!isOpen) return;
    const dockEl = hostEl.querySelector('.fe-dock');
    if (!dockEl) return;

    if (window.innerWidth >= 1024) {
      dockEl.style.top = '12px';
      dockEl.style.bottom = '12px';
      return;
    }

    const stageEl = getStageEl?.();
    const headerEl = stageEl?.querySelector('.slide-header');
    const footerEl = stageEl?.querySelector('.slide-footer');
    const headerRect = headerEl?.getBoundingClientRect();
    const footerRect = footerEl?.getBoundingClientRect();

    const topPx = headerRect ? Math.max(12, Math.round(headerRect.bottom + 8)) : 60;
    const bottomPx = footerRect
      ? Math.max(12, Math.round(window.innerHeight - footerRect.top + 8))
      : 60;

    dockEl.style.top = `${topPx}px`;
    dockEl.style.bottom = `${bottomPx}px`;
  }

  function handleWindowResize() {
    syncDockBounds();
  }

  function takeSnapshot() {
    return deepClone({
      title: deck.title || '',
      subtitle: deck.subtitle || '',
      slides: deck.slides || [],
      slideIndex: getCurrentIndex()
    });
  }

  function recordMutation({ typingKey = null, fullDeckChanged = false } = {}) {
    const now = Date.now();
    if (typingKey && typingKey === lastTypingKey && now - lastTypingTs < 600 && undoStack.length > 1) {
      undoStack[undoStack.length - 1] = takeSnapshot();
    } else {
      undoStack.push(takeSnapshot());
      if (undoStack.length > MAX_HISTORY) undoStack.shift();
    }
    lastTypingKey = typingKey || '';
    lastTypingTs = now;
    redoStack.length = 0;

    isDirty = true;
    saveState = 'unsaved';
    syncHeaderUi();
    onLivePatch({ fullDeckChanged });
    canvasEditor.syncOverlay();
  }

  function restoreSnapshot(snap) {
    if (!snap) return;
    deck.title = snap.title;
    deck.subtitle = snap.subtitle;
    deck.slides.splice(0, deck.slides.length, ...deepClone(snap.slides));
    isDirty = true;
    saveState = 'unsaved';
    const clamped = Math.max(1, Math.min(deck.slides.length, snap.slideIndex || getCurrentIndex()));
    onLivePatch({ fullDeckChanged: true });
    if (clamped !== getCurrentIndex()) {
      onSelectSlide(clamped);
    }
    renderDock();
    canvasEditor.syncOverlay();
  }

  function undo() {
    if (undoStack.length <= 1) return false;
    const current = undoStack.pop();
    redoStack.push(current);
    const prev = undoStack[undoStack.length - 1];
    lastTypingKey = '';
    restoreSnapshot(prev);
    showToast(t('seToastUndo'));
    return true;
  }

  function redo() {
    if (redoStack.length === 0) return false;
    const next = redoStack.pop();
    undoStack.push(next);
    lastTypingKey = '';
    restoreSnapshot(next);
    showToast(t('seToastRedo'));
    return true;
  }

  function insertSlideAt(insertIdx, templateType = 'editorial') {
    const safeIdx = Math.max(0, Math.min(deck.slides.length, insertIdx));
    let newSlide = null;
    if (templateType === 'canvas') {
      newSlide = createBlankCanvasSlide();
    } else {
      const tpl =
        CONTENT_TEMPLATES.find((item) => item.type === templateType) ||
        CONTENT_TEMPLATES.find((item) => item.type === 'editorial') ||
        CONTENT_TEMPLATES[0];
      newSlide = tpl.create(deck);
    }
    deck.slides.splice(safeIdx, 0, newSlide);
    // Keep any custom TOC target page numbers accurate after insertion
    deck.slides.forEach((s) => {
      if (s.type === 'toc' && Array.isArray(s.items)) {
        s.items.forEach((it) => {
          if (typeof it.target === 'number' && it.target >= safeIdx + 1) {
            it.target += 1;
          }
        });
      }
    });
    selectedCanvasElId = null;
    pendingInsertIdx = null;
    activeTab = 'edit';
    recordMutation({ fullDeckChanged: true });
    onSelectSlide(safeIdx + 1);
    renderDock();
    showToast(t('seToastAdded', { n: pad2(safeIdx + 1) }));
  }

  function openAddSlideAt(insertIdx) {
    if (!isOpen) setOpen(true);
    pendingInsertIdx =
      typeof insertIdx === 'number' && !Number.isNaN(insertIdx)
        ? Math.max(0, Math.min(deck.slides.length, insertIdx))
        : null;
    activeTab = 'add';
    renderDock();
    requestAnimationFrame(() => {
      hostEl.querySelector('#fe-tpl-search')?.focus();
    });
  }

  function moveSlide(fromIdx, toIdx) {
    const len = deck.slides.length;
    if (fromIdx < 0 || fromIdx >= len || toIdx < 0 || toIdx >= len || fromIdx === toIdx) return;
    const activeSlideRef = deck.slides[getCurrentIndex() - 1];
    const [moved] = deck.slides.splice(fromIdx, 1);
    deck.slides.splice(toIdx, 0, moved);
    const nextActiveIdx = Math.max(0, deck.slides.indexOf(activeSlideRef));
    recordMutation({ fullDeckChanged: true });
    onSelectSlide(nextActiveIdx + 1);
    renderDock();
    showToast(t('seToastMoved', { n: pad2(toIdx + 1) }));
  }

  function deleteCurrentSlide() {
    if (deck.slides.length <= 1) return;
    const idx = getCurrentIndex() - 1;
    const s = deck.slides[idx];
    const label = stripMarkup(s?.title || s?.quote || `Slide ${idx + 1}`);
    if (!window.confirm(t('seConfirmDelSlide', { n: pad2(idx + 1), label }))) return;
    deck.slides.splice(idx, 1);
    deck.slides.forEach((sl) => {
      if (sl.type === 'toc' && Array.isArray(sl.items)) {
        sl.items.forEach((it) => {
          if (typeof it.target === 'number' && it.target > idx + 1) {
            it.target = Math.max(1, it.target - 1);
          }
        });
      }
    });
    const nextSlideNum = Math.max(1, Math.min(deck.slides.length, idx + 1));
    recordMutation({ fullDeckChanged: true });
    onSelectSlide(nextSlideNum);
    renderDock();
  }

  function showToast(msg) {
    const toastEl = hostEl.querySelector('[data-fe-toast]');
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2200);
  }

  async function saveDeckToDisk() {
    if (isSaving) return;
    if (!deck.relDir) {
      showToast('Deck does not have a local directory.');
      return;
    }
    isSaving = true;
    saveState = 'saving';
    syncHeaderUi();

    try {
      const resp = await fetch('/@api/save-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relDir: deck.relDir,
          deckData: {
            title: deck.title,
            subtitle: deck.subtitle || '',
            defaultTheme: deck.defaultTheme || 'du-kich',
            defaultGrid: deck.defaultGrid !== false,
            slides: deck.slides
          }
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        isSaving = false;
        saveState = 'error';
        syncHeaderUi();
        window.alert(data.error || t('serverError'));
        return;
      }
      isSaving = false;
      isDirty = false;
      externalUpdateData = null;
      saveState = 'saved';
      syncHeaderUi();
      renderExternalBanner();
      showToast(t('seToastSaved'));
    } catch {
      isSaving = false;
      saveState = 'error';
      syncHeaderUi();
      window.alert(t('serverError'));
    }
  }

  const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

  async function uploadImageFile(file, onUploaded) {
    if (!file) return;
    if (!ALLOWED_IMAGE_MIME.has(String(file.type || '').toLowerCase())) {
      showToast('PNG, JPG, WEBP only.');
      return;
    }
    showToast('Uploading...');
    try {
      const resp = await fetch('/@api/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-Deck-Reldir': encodeURIComponent(deck.relDir || deck.slug),
          'X-Image-Filename': encodeURIComponent(file.name || 'image.png')
        },
        body: file
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok || !data.filename) {
        window.alert(data.error || 'Upload failed.');
        return;
      }
      registerRuntimeDeckImage(deck.slug, data.filename, data.url);
      onUploaded(data.filename, data.url);
      showToast(`+ ${data.filename}`);
    } catch {
      window.alert(t('serverError'));
    }
  }

  function applyExternalDeckData(freshData) {
    if (!freshData || !Array.isArray(freshData.slides) || freshData.slides.length === 0) return;
    deck.title = freshData.title || freshData.meta?.title || deck.title;
    deck.subtitle = freshData.subtitle || freshData.meta?.subtitle || '';
    deck.slides.splice(0, deck.slides.length, ...deepClone(freshData.slides));
    undoStack.length = 0;
    undoStack.push(takeSnapshot());
    redoStack.length = 0;
    isDirty = false;
    externalUpdateData = null;
    saveState = 'synced';
    const clamped = Math.max(1, Math.min(deck.slides.length, getCurrentIndex()));
    onLivePatch({ fullDeckChanged: true });
    if (clamped !== getCurrentIndex()) {
      onSelectSlide(clamped);
    }
    if (isOpen) {
      renderDock();
    }
    showToast(t('seSynced'));
  }

  // Listen to external AI edits on slides.json via Vite HMR custom event
  function handleExternalWsUpdate(payload) {
    if (!payload || payload.relDir !== deck.relDir) return;
    fetch(`/@api/read-deck?relDir=${encodeURIComponent(deck.relDir)}`)
      .then((r) => r.json())
      .then((res) => {
        if (!res.ok || !res.data) return;
        if (!isDirty) {
          applyExternalDeckData(res.data);
        } else {
          externalUpdateData = res.data;
          if (isOpen) renderExternalBanner();
        }
      })
      .catch(() => {});
  }

  if (import.meta.hot) {
    import.meta.hot.on('deck-external-update', handleExternalWsUpdate);
  }

  function applyQuickFormat(kind) {
    const el = activeFieldEl;
    if (!el || !hostEl.contains(el)) {
      showToast('Select a text field first.');
      return;
    }
    const val = el.value || '';
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;
    const selected = val.slice(start, end);

    let replacement = '';
    let selOffsetStart = 0;
    let selOffsetEnd = 0;

    if (kind === 'bold') {
      const inner = selected || 'bold';
      replacement = `**${inner}**`;
      selOffsetStart = 2;
      selOffsetEnd = 2 + inner.length;
    } else if (kind === 'italic') {
      const inner = selected || 'accent';
      replacement = `*${inner}*`;
      selOffsetStart = 1;
      selOffsetEnd = 1 + inner.length;
    } else if (kind === 'highlight') {
      const inner = selected || 'highlight';
      replacement = `==${inner}==`;
      selOffsetStart = 2;
      selOffsetEnd = 2 + inner.length;
    } else {
      return;
    }

    el.value = val.slice(0, start) + replacement + val.slice(end);
    el.focus();
    el.setSelectionRange(start + selOffsetStart, start + selOffsetEnd);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function getSaveButtonLabel() {
    if (isSaving || saveState === 'saving') return t('seSaving');
    if (isDirty) return t('seSave');
    if (saveState === 'error') return t('seSaveErr');
    if (saveState === 'synced') return t('seSynced');
    return t('seSaved');
  }

  function syncHeaderUi() {
    const undoBtn = hostEl.querySelector('[data-fe-action="undo"]');
    const redoBtn = hostEl.querySelector('[data-fe-action="redo"]');
    const saveBtn = hostEl.querySelector('[data-fe-action="save"]');
    const movePrevBtn = hostEl.querySelector('[data-fe-action="move-prev"]');
    const moveNextBtn = hostEl.querySelector('[data-fe-action="move-next"]');
    const delBtn = hostEl.querySelector('[data-fe-action="delete-slide"]');
    const slidePosEl = hostEl.querySelector('[data-fe-slide-pos]');

    const idx = getCurrentIndex() - 1;
    if (undoBtn) undoBtn.disabled = undoStack.length <= 1;
    if (redoBtn) redoBtn.disabled = redoStack.length === 0;
    if (movePrevBtn) movePrevBtn.disabled = idx <= 0;
    if (moveNextBtn) moveNextBtn.disabled = idx >= deck.slides.length - 1;
    if (delBtn) delBtn.disabled = deck.slides.length <= 1;
    if (slidePosEl) {
      slidePosEl.textContent = t('seSlidePos', {
        cur: pad2(idx + 1),
        tot: pad2(deck.slides.length)
      });
    }
    if (saveBtn) {
      saveBtn.disabled = isSaving;
      saveBtn.classList.toggle('is-dirty', isDirty);
      saveBtn.textContent = getSaveButtonLabel();
    }
  }

  function renderExternalBanner() {
    const slot = hostEl.querySelector('[data-fe-ext-banner]');
    if (!slot) return;
    if (!externalUpdateData) {
      slot.innerHTML = '';
      slot.hidden = true;
      return;
    }
    slot.hidden = false;
    slot.innerHTML = `
      <div class="fe-ext-banner">
        <span>${escapeHtml(t('seExtUpdated'))}</span>
        <div class="fe-ext-actions">
          <button type="button" class="fe-mini-btn is-accent" data-fe-ext="accept">${escapeHtml(t('seExtAccept'))}</button>
          <button type="button" class="fe-mini-btn" data-fe-ext="dismiss">${escapeHtml(t('seExtDismiss'))}</button>
        </div>
      </div>
    `;
    slot.querySelector('[data-fe-ext="accept"]')?.addEventListener('click', () => {
      applyExternalDeckData(externalUpdateData);
    });
    slot.querySelector('[data-fe-ext="dismiss"]')?.addEventListener('click', () => {
      externalUpdateData = null;
      renderExternalBanner();
    });
  }

  function convertSlideType(slide, nextType) {
    if (!EDITABLE_TYPES.has(nextType) || slide.type === nextType) return;
    const prevTitle = slide.title || slide.quote || deck.title || 'Slide *title*';
    const prevKicker = slide.kicker || slide.chapter || 'KEY POINT';
    const tpl = CONTENT_TEMPLATES.find((item) => item.type === nextType);
    const fresh = tpl ? tpl.create(deck) : { type: nextType };

    const prevBodyArr = Array.isArray(slide.body)
      ? slide.body
      : slide.body
        ? [slide.body]
        : Array.isArray(slide.points) && slide.points.length > 0
          ? slide.points
          : null;

    Object.keys(slide).forEach((k) => delete slide[k]);
    Object.assign(slide, fresh);
    if (nextType === 'quote') {
      slide.quote = prevTitle;
      slide.chapter = prevKicker;
    } else {
      slide.title = prevTitle;
      slide.kicker = prevKicker;
      if (prevBodyArr && (nextType === 'editorial' || nextType === 'split')) {
        slide.body = prevBodyArr;
      }
      if (prevBodyArr && nextType === 'closing') {
        slide.points = prevBodyArr;
      }
    }
  }

  function renderImageDropField({ label, currentFile, focusKey }) {
    const resolved = currentFile ? resolveDeckImage(deck.slug, currentFile) : null;
    return `
      <div class="fe-field" data-fe-focus-wrap="${escapeHtml(focusKey)}">
        <span class="fe-label">${escapeHtml(label)}</span>
        <div class="fe-img-dropzone" data-fe-dropzone="${escapeHtml(focusKey)}">
          ${
            resolved
              ? `<div class="fe-img-preview">
                  <img src="${escapeHtml(resolved)}" alt="">
                  <div class="fe-img-meta">
                    <span class="fe-img-name" title="${escapeHtml(currentFile)}">${escapeHtml(currentFile)}</span>
                    <div class="fe-img-btns">
                      <label class="fe-mini-btn">${escapeHtml(t('seChangeImg'))}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-fe-file-input="${escapeHtml(focusKey)}"></label>
                      <button type="button" class="fe-mini-btn is-danger" data-fe-clear-img="${escapeHtml(focusKey)}">${escapeHtml(t('seRemoveImg'))}</button>
                    </div>
                  </div>
                </div>`
              : `<label class="fe-img-empty">
                  <span class="fe-img-empty-title">+ ${escapeHtml(t('seDropTitle'))}</span>
                  <span class="fe-img-empty-sub">decks/${escapeHtml(deck.slug)}/images/</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden data-fe-file-input="${escapeHtml(focusKey)}">
                </label>`
          }
        </div>
      </div>
    `;
  }

  function bindDropzoneEvents(container, focusKey, onSetFilename) {
    const zone = container.querySelector(`[data-fe-dropzone="${focusKey}"]`);
    const fileInput = container.querySelector(`[data-fe-file-input="${focusKey}"]`);
    const clearBtn = container.querySelector(`[data-fe-clear-img="${focusKey}"]`);

    fileInput?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) {
        uploadImageFile(f, (filename) => {
          onSetFilename(filename);
        });
      }
    });

    clearBtn?.addEventListener('click', () => {
      onSetFilename('');
    });

    if (zone) {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('is-dragover');
      });
      zone.addEventListener('dragleave', () => {
        zone.classList.remove('is-dragover');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('is-dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) {
          uploadImageFile(f, (filename) => {
            onSetFilename(filename);
          });
        }
      });
    }
  }

  function renderTemplateGridCards() {
    const q = templateQuery.trim().toLowerCase();
    const filtered = CONTENT_TEMPLATES.filter((tpl) => {
      if (!q) return true;
      const localizedName = t(tpl.nameKey).toLowerCase();
      return (
        localizedName.includes(q) ||
        tpl.badge.toLowerCase().includes(q) ||
        tpl.type.toLowerCase().includes(q) ||
        tpl.searchTags.includes(q)
      );
    });

    if (filtered.length === 0) {
      return `<div class="fe-tpl-empty">${escapeHtml(t('seNoTplMatch'))}</div>`;
    }

    return filtered
      .map(
        (tpl) => `
        <button type="button" class="fe-tpl-card" data-fe-insert-tpl="${tpl.type}">
          <div class="fe-tpl-thumb" aria-hidden="true">
            ${renderTemplateThumb(tpl.type)}
          </div>
          <span class="fe-tpl-name">${escapeHtml(t(tpl.nameKey))}</span>
        </button>`
      )
      .join('');
  }

  function bindAddSlideGridEvents(gridEl) {
    if (!gridEl) return;
    gridEl.querySelectorAll('[data-fe-insert-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.feInsertTpl;
        const targetIdx = pendingInsertIdx !== null ? pendingInsertIdx : getCurrentIndex();
        insertSlideAt(targetIdx, type);
      });
    });
  }

  function renderAddSlideTab() {
    const bodySlot = hostEl.querySelector('[data-fe-tab-panel]');
    if (!bodySlot) return;

    const targetLabel =
      pendingInsertIdx !== null
        ? t('seInsertAtBanner', { n: pad2(pendingInsertIdx + 1) })
        : t('seInsertAfterHint', { n: pad2(getCurrentIndex()) });

    bodySlot.innerHTML = `
      <div class="fe-add-body">
        <div class="fe-add-pos-bar ${pendingInsertIdx !== null ? 'is-pinned' : ''}">
          <span class="fe-add-pos-text">${escapeHtml(targetLabel)}</span>
          ${
            pendingInsertIdx !== null
              ? `<button type="button" class="fe-mini-btn" data-fe-reset-insert>${escapeHtml(t('seResetInsertPos'))}</button>`
              : ''
          }
        </div>
        <button type="button" class="fe-blank-card" data-fe-insert-tpl="canvas">
          <span class="fe-blank-ico" aria-hidden="true">
            <svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.35">
              <rect x="2" y="2" width="10" height="7" rx="1.5"/>
              <rect x="14" y="5" width="8" height="9" rx="1.5" stroke-dasharray="2 1.5"/>
            </svg>
          </span>
          <span class="fe-blank-meta">
            <strong>${escapeHtml(t('seBlankTitle'))}</strong>
            <small>${escapeHtml(t('seBlankSub'))}</small>
          </span>
          <span class="fe-blank-plus">+</span>
        </button>
        <div class="fe-add-sec-label">${escapeHtml(t('seTemplatesHead'))}</div>
        <div class="fe-tpl-search-wrap">
          <input
            type="search"
            id="fe-tpl-search"
            class="fe-tpl-search"
            value="${escapeHtml(templateQuery)}"
            placeholder="${escapeHtml(t('seSearchTplPh'))}"
            autocomplete="off"
          >
          <span class="fe-tpl-search-ico" aria-hidden="true">${SVG_ICONS.search}</span>
        </div>
        <div class="fe-tpl-grid" data-fe-tpl-grid>
          ${renderTemplateGridCards()}
        </div>
      </div>
    `;

    bodySlot.querySelector('[data-fe-reset-insert]')?.addEventListener('click', () => {
      pendingInsertIdx = null;
      renderAddSlideTab();
    });

    bodySlot.querySelector('.fe-blank-card')?.addEventListener('click', () => {
      const targetIdx = pendingInsertIdx !== null ? pendingInsertIdx : getCurrentIndex();
      insertSlideAt(targetIdx, 'canvas');
    });

    const searchInput = bodySlot.querySelector('#fe-tpl-search');
    const gridEl = bodySlot.querySelector('[data-fe-tpl-grid]');
    searchInput?.addEventListener('input', (e) => {
      templateQuery = e.target.value;
      if (gridEl) {
        gridEl.innerHTML = renderTemplateGridCards();
        bindAddSlideGridEvents(gridEl);
      }
    });

    bindAddSlideGridEvents(gridEl);
  }

  function renderCanvasInspector(slide, bodyEl, fmtRowEl) {
    if (!Array.isArray(slide.elements)) slide.elements = [];
    const slideIdx = getCurrentIndex() - 1;
    let selEl = selectedCanvasElId
      ? slide.elements.find((item) => item.id === selectedCanvasElId) || null
      : null;
    if (!selEl) selectedCanvasElId = null;

    if (fmtRowEl) {
      fmtRowEl.hidden = !(selEl && (selEl.kind === 'text' || selEl.kind === 'card' || selEl.kind === 'shape' || selEl.kind === 'badge'));
    }

    const paletteKinds = [
      { kind: 'text', icon: 'T', key: 'seElText' },
      { kind: 'image', icon: '▣', key: 'seElImage' },
      { kind: 'card', icon: '▤', key: 'seElCard' },
      { kind: 'shape', icon: '▢', key: 'seElShape' },
      { kind: 'badge', icon: '◉', key: 'seElBadge' },
      { kind: 'line', icon: '→', key: 'seElLine' }
    ];

    const paletteHtml = `
      <section class="fe-sec">
        <div class="fe-sec-head">
          <span class="fe-sec-title">${escapeHtml(t('seSecElements'))}</span>
        </div>
        <div class="fe-el-palette">
          ${paletteKinds
            .map(
              (item) => `
            <button type="button" class="fe-el-tile" draggable="true" data-fe-add-cv-el="${item.kind}">
              <span class="fe-el-tile-ico">${item.icon}</span>
              <span class="fe-el-tile-lbl">${escapeHtml(t(item.key))}</span>
            </button>`
            )
            .join('')}
        </div>
      </section>
    `;

    const textSwatches = [
      { id: 'ink', css: 'var(--ink-primary)' },
      { id: 'muted', css: 'var(--ink-secondary)' },
      { id: 'accent', css: 'var(--accent)' },
      { id: 'brand', css: 'var(--brand-emphasis)' },
      { id: 'white', css: '#FFFFFF' }
    ];
    const bgSwatches = [
      { id: 'transparent', css: '', none: true },
      { id: 'card', css: 'var(--card-bg)' },
      { id: 'elevated', css: 'var(--paper-elevated)' },
      { id: 'accent-soft', css: 'var(--accent-soft)' },
      { id: 'accent', css: 'var(--accent)' },
      { id: 'brand', css: 'var(--brand-emphasis)' }
    ];

    let selectedHtml = '';
    if (!selEl) {
      selectedHtml = `
        <section class="fe-sec">
          <p class="fe-hint">${escapeHtml(t('seSelectHint'))}</p>
        </section>
      `;
    } else {
      const selIdx = slide.elements.indexOf(selEl);
      let contentInner = '';
      if (selEl.kind === 'text' || selEl.kind === 'badge') {
        contentInner = `
          <textarea class="fe-textarea" rows="${selEl.kind === 'badge' ? 1 : 3}" data-fe-cv-prop="text" data-fe-cv-focus-content>${escapeHtml(selEl.text || '')}</textarea>
        `;
      } else if (selEl.kind === 'card') {
        contentInner = `
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <input type="text" class="fe-input" data-fe-cv-prop="title" value="${escapeHtml(selEl.title || '')}">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seSecContent'))}</span>
            <textarea class="fe-textarea" rows="3" data-fe-cv-prop="text" data-fe-cv-focus-content>${escapeHtml(selEl.text || '')}</textarea>
          </label>
        `;
      } else if (selEl.kind === 'image') {
        contentInner = `
          ${renderImageDropField({
            label: t('seElImage'),
            currentFile: selEl.image || '',
            focusKey: 'canvasImg'
          })}
          <div class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldImgFit'))}</span>
            <div class="fe-seg-pill">
              <button type="button" class="fe-seg-opt ${selEl.imageFit !== 'contain' ? 'is-active' : ''}" data-fe-cv-fit="cover">${escapeHtml(t('seFitCover'))}</button>
              <button type="button" class="fe-seg-opt ${selEl.imageFit === 'contain' ? 'is-active' : ''}" data-fe-cv-fit="contain">${escapeHtml(t('seFitContain'))}</button>
            </div>
          </div>
        `;
      } else if (selEl.kind === 'shape') {
        const isCircle = selEl.shapeKind === 'circle';
        contentInner = `
          <div class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldShapeKind'))}</span>
            <div class="fe-seg-pill">
              <button type="button" class="fe-seg-opt ${!isCircle ? 'is-active' : ''}" data-fe-cv-shape="rect">${escapeHtml(t('seShapeRect'))}</button>
              <button type="button" class="fe-seg-opt ${isCircle ? 'is-active' : ''}" data-fe-cv-shape="circle">${escapeHtml(t('seShapeCircle'))}</button>
            </div>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seSecContent'))}</span>
            <input type="text" class="fe-input" data-fe-cv-prop="text" data-fe-cv-focus-content value="${escapeHtml(selEl.text || '')}">
          </label>
        `;
      } else if (selEl.kind === 'line') {
        const hasArrow = selEl.lineArrow !== false;
        contentInner = `
          <div class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldArrowHead'))}</span>
            <div class="fe-seg-pill">
              <button type="button" class="fe-seg-opt ${hasArrow ? 'is-active' : ''}" data-fe-cv-arrow="on">${escapeHtml(t('seOn'))}</button>
              <button type="button" class="fe-seg-opt ${!hasArrow ? 'is-active' : ''}" data-fe-cv-arrow="off">${escapeHtml(t('seOff'))}</button>
            </div>
          </div>
        `;
      }

      const showTypo = selEl.kind === 'text' || selEl.kind === 'card' || selEl.kind === 'shape' || selEl.kind === 'badge';
      const curAlign = selEl.align || 'left';
      const curBorder = Boolean(selEl.border);
      const hexTxt = /^#([0-9a-f]{6})$/i.test(selEl.color || '') ? selEl.color : '#1C1B19';
      const hexBg = /^#([0-9a-f]{6})$/i.test(selEl.bg || '') ? selEl.bg : '#FFFFFF';

      selectedHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <div class="fe-cv-layer-bar">
            <button type="button" class="fe-mini-btn" data-fe-cv-layer="up" ${selIdx >= slide.elements.length - 1 ? 'disabled' : ''}>${escapeHtml(t('seBringFwd'))}</button>
            <button type="button" class="fe-mini-btn" data-fe-cv-layer="down" ${selIdx <= 0 ? 'disabled' : ''}>${escapeHtml(t('seSendBwd'))}</button>
            <button type="button" class="fe-mini-btn" data-fe-cv-layer="dup">${escapeHtml(t('seDuplicate'))}</button>
            <button type="button" class="fe-mini-btn is-danger" data-fe-cv-layer="del">${escapeHtml(t('delete'))}</button>
          </div>
          ${contentInner}
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecPosition'))}</span>
          </div>
          <div class="fe-num-grid">
            <label class="fe-num-box"><span class="fe-num-tag">X</span><input type="number" step="0.5" class="fe-num-input" data-fe-cv-num="x" value="${Number(selEl.x ?? 0)}"></label>
            <label class="fe-num-box"><span class="fe-num-tag">Y</span><input type="number" step="0.5" class="fe-num-input" data-fe-cv-num="y" value="${Number(selEl.y ?? 0)}"></label>
            <label class="fe-num-box"><span class="fe-num-tag">W</span><input type="number" min="2" max="100" step="0.5" class="fe-num-input" data-fe-cv-num="w" value="${Number(selEl.w ?? 20)}"></label>
            <label class="fe-num-box"><span class="fe-num-tag">H</span><input type="number" min="2" max="100" step="0.5" class="fe-num-input" data-fe-cv-num="h" value="${Number(selEl.h ?? 12)}"></label>
          </div>
        </section>

        ${
          showTypo
            ? `<section class="fe-sec">
                <div class="fe-sec-head">
                  <span class="fe-sec-title">${escapeHtml(t('seSecTypo'))}</span>
                </div>
                <div class="fe-inline-pair is-2col">
                  <label class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldFontSize'))}</span>
                    <input type="number" min="0.8" max="6.5" step="0.1" class="fe-input" data-fe-cv-num="fontSize" value="${Number(selEl.fontSize ?? 1.6)}">
                  </label>
                  <label class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldWeight'))}</span>
                    <select class="fe-select" data-fe-cv-num="fontWeight">
                      <option value="400" ${Number(selEl.fontWeight) === 400 ? 'selected' : ''}>Regular (400)</option>
                      <option value="600" ${Number(selEl.fontWeight) === 600 ? 'selected' : ''}>Semibold (600)</option>
                      <option value="700" ${Number(selEl.fontWeight || 700) === 700 ? 'selected' : ''}>Bold (700)</option>
                      <option value="800" ${Number(selEl.fontWeight) === 800 ? 'selected' : ''}>Extra (800)</option>
                    </select>
                  </label>
                </div>
                <div class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldAlign'))}</span>
                  <div class="fe-seg-pill">
                    <button type="button" class="fe-seg-opt ${curAlign === 'left' ? 'is-active' : ''}" data-fe-cv-align="left">${escapeHtml(t('seAlignLeft'))}</button>
                    <button type="button" class="fe-seg-opt ${curAlign === 'center' ? 'is-active' : ''}" data-fe-cv-align="center">${escapeHtml(t('seAlignCenter'))}</button>
                    <button type="button" class="fe-seg-opt ${curAlign === 'right' ? 'is-active' : ''}" data-fe-cv-align="right">${escapeHtml(t('seAlignRight'))}</button>
                  </div>
                </div>
                <div class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldTextColor'))}</span>
                  <div class="fe-color-row">
                    ${textSwatches
                      .map(
                        (sw) =>
                          `<button type="button" class="fe-swatch ${(selEl.color || 'ink') === sw.id ? 'is-active' : ''}" style="background:${sw.css};" data-fe-cv-color="${sw.id}" title="${sw.id}"></button>`
                      )
                      .join('')}
                    <input type="color" class="fe-color-picker" data-fe-cv-color-pick value="${hexTxt}" title="Custom">
                  </div>
                </div>
              </section>`
            : ''
        }

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecStyle'))}</span>
          </div>
          ${
            selEl.kind === 'line'
              ? `<div class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldTextColor'))}</span>
                  <div class="fe-color-row">
                    ${textSwatches
                      .map(
                        (sw) =>
                          `<button type="button" class="fe-swatch ${(selEl.color || 'accent') === sw.id ? 'is-active' : ''}" style="background:${sw.css};" data-fe-cv-color="${sw.id}" title="${sw.id}"></button>`
                      )
                      .join('')}
                    <input type="color" class="fe-color-picker" data-fe-cv-color-pick value="${hexTxt}" title="Custom">
                  </div>
                </div>`
              : `<div class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldBg'))}</span>
                  <div class="fe-color-row">
                    ${bgSwatches
                      .map(
                        (sw) =>
                          `<button type="button" class="fe-swatch ${sw.none ? 'fe-swatch-none ' : ''}${(selEl.bg || 'transparent') === sw.id ? 'is-active' : ''}" ${sw.css ? `style="background:${sw.css};"` : ''} data-fe-cv-bg="${sw.id}" title="${sw.id}"></button>`
                      )
                      .join('')}
                    <input type="color" class="fe-color-picker" data-fe-cv-bg-pick value="${hexBg}" title="Custom">
                  </div>
                </div>
                <div class="fe-inline-pair is-2col">
                  <div class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldBorder'))}</span>
                    <div class="fe-seg-pill">
                      <button type="button" class="fe-seg-opt ${curBorder ? 'is-active' : ''}" data-fe-cv-border="on">${escapeHtml(t('seOn'))}</button>
                      <button type="button" class="fe-seg-opt ${!curBorder ? 'is-active' : ''}" data-fe-cv-border="off">${escapeHtml(t('seOff'))}</button>
                    </div>
                  </div>
                  <label class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldRadius'))}</span>
                    <input type="number" min="0" max="99" step="2" class="fe-input" data-fe-cv-num="radius" value="${Number(selEl.radius ?? 8)}">
                  </label>
                </div>`
          }
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldOpacity'))} (${Number(selEl.opacity ?? 100)}%)</span>
            <input type="range" min="15" max="100" step="5" data-fe-cv-num="opacity" value="${Number(selEl.opacity ?? 100)}">
          </label>
        </section>
      `;
    }

    const layersListHtml =
      slide.elements.length > 0
        ? `<section class="fe-sec">
            <div class="fe-sec-head">
              <span class="fe-sec-title">${escapeHtml(t('seSecLayers', { n: slide.elements.length }))}</span>
            </div>
            <div class="fe-cv-layers">
              ${slide.elements
                .slice()
                .reverse()
                .map((el) => {
                  const preview = stripMarkup(el.title || el.text || el.image || el.kind || '');
                  return `
                    <button type="button" class="fe-cv-layer-item ${el.id === selectedCanvasElId ? 'is-active' : ''}" data-fe-cv-select="${escapeHtml(el.id)}">
                      <span class="fe-cv-layer-kind">${escapeHtml(el.kind)}</span>
                      <span class="fe-cv-layer-name">${escapeHtml(preview || '-')}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </section>`
        : '';

    bodyEl.innerHTML = paletteHtml + selectedHtml + layersListHtml;

    // Palette clicks + drag-out to canvas
    bodyEl.querySelectorAll('[data-fe-add-cv-el]').forEach((btn) => {
      const kind = btn.dataset.feAddCvEl;
      btn.addEventListener('click', () => addCanvasElement(kind));
      btn.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/x-dk-canvas-kind', kind);
        e.dataTransfer.effectAllowed = 'copy';
      });
    });

    // Layer selection clicks
    bodyEl.querySelectorAll('[data-fe-cv-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCanvasElId = btn.dataset.feCvSelect;
        renderInspectorBody();
        canvasEditor.syncOverlay();
      });
    });

    if (!selEl) return;

    // Track focused inputs for Quick Format Bar (B, I, HL)
    bodyEl.querySelectorAll('.fe-input, .fe-textarea').forEach((inp) => {
      inp.addEventListener('focus', () => {
        activeFieldEl = inp;
      });
    });

    // Layer actions
    bodyEl.querySelectorAll('[data-fe-cv-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.feCvLayer;
        const idx = slide.elements.indexOf(selEl);
        if (idx < 0) return;
        if (action === 'up' && idx < slide.elements.length - 1) {
          slide.elements.splice(idx, 1);
          slide.elements.splice(idx + 1, 0, selEl);
          recordMutation();
          renderInspectorBody();
        } else if (action === 'down' && idx > 0) {
          slide.elements.splice(idx, 1);
          slide.elements.splice(idx - 1, 0, selEl);
          recordMutation();
          renderInspectorBody();
        } else if (action === 'dup') {
          const clone = deepClone(selEl);
          clone.id = `cv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          clone.x = Math.min(92, Number(clone.x || 0) + 2.5);
          clone.y = Math.min(92, Number(clone.y || 0) + 2.5);
          slide.elements.splice(idx + 1, 0, clone);
          selectedCanvasElId = clone.id;
          recordMutation();
          renderInspectorBody();
          showToast(t('seToastDuplicated'));
        } else if (action === 'del') {
          slide.elements.splice(idx, 1);
          selectedCanvasElId = null;
          recordMutation();
          renderInspectorBody();
        }
      });
    });

    // Text/title properties
    bodyEl.querySelectorAll('[data-fe-cv-prop]').forEach((inp) => {
      const prop = inp.dataset.feCvProp;
      inp.addEventListener('input', () => {
        selEl[prop] = inp.value;
        recordMutation({ typingKey: `${slideIdx}:cv:${selEl.id}:${prop}` });
      });
    });

    // Numeric / range properties (x, y, w, h, fontSize, fontWeight, radius, opacity)
    bodyEl.querySelectorAll('[data-fe-cv-num]').forEach((inp) => {
      const prop = inp.dataset.feCvNum;
      const evt = inp.tagName === 'SELECT' ? 'change' : 'input';
      inp.addEventListener(evt, () => {
        const val = parseFloat(inp.value);
        if (Number.isNaN(val)) return;
        selEl[prop] = val;
        if (prop === 'opacity') {
          const lbl = inp.previousElementSibling;
          if (lbl) lbl.textContent = `${t('seFieldOpacity')} (${val}%)`;
        }
        recordMutation({ typingKey: `${slideIdx}:cvN:${selEl.id}:${prop}` });
      });
    });

    // Segmented controls
    bodyEl.querySelectorAll('[data-fe-cv-align]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.align = btn.dataset.feCvAlign;
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-cv-fit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.imageFit = btn.dataset.feCvFit === 'contain' ? 'contain' : 'cover';
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-cv-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.shapeKind = btn.dataset.feCvShape === 'circle' ? 'circle' : 'rect';
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-cv-arrow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.lineArrow = btn.dataset.feCvArrow !== 'off';
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-cv-border]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.border = btn.dataset.feCvBorder === 'on';
        recordMutation();
        renderInspectorBody();
      });
    });

    // Swatches & Color Pickers
    bodyEl.querySelectorAll('[data-fe-cv-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.color = btn.dataset.feCvColor;
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelector('[data-fe-cv-color-pick]')?.addEventListener('input', (e) => {
      selEl.color = e.target.value;
      recordMutation({ typingKey: `${slideIdx}:cvCol:${selEl.id}` });
    });
    bodyEl.querySelectorAll('[data-fe-cv-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selEl.bg = btn.dataset.feCvBg;
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelector('[data-fe-cv-bg-pick]')?.addEventListener('input', (e) => {
      selEl.bg = e.target.value;
      recordMutation({ typingKey: `${slideIdx}:cvBg:${selEl.id}` });
    });

    if (selEl.kind === 'image') {
      bindDropzoneEvents(bodyEl, 'canvasImg', (filename) => {
        selEl.image = filename;
        recordMutation();
        renderInspectorBody();
      });
    }
  }

  function renderInspectorBody() {
    const bodyEl = hostEl.querySelector('[data-fe-inspector-body]');
    const fmtRowEl = hostEl.querySelector('[data-fe-fmt-row]');
    if (!bodyEl) return;

    const slideIdx = getCurrentIndex() - 1;
    const slide = deck.slides[slideIdx];
    if (!slide) return;

    if (slide.type === 'canvas') {
      renderCanvasInspector(slide, bodyEl, fmtRowEl);
      canvasEditor.syncOverlay();
      return;
    }

    const isEditable = EDITABLE_TYPES.has(slide.type);
    if (fmtRowEl) fmtRowEl.hidden = !isEditable;

    if (!isEditable) {
      const kindName =
        slide.type === 'questions'
          ? 'Questions'
          : slide.type === 'review'
            ? 'Live Review'
            : `Layout (${slide.type})`;
      bodyEl.innerHTML = `
        <div class="fe-sec">
          <div class="fe-readonly-box">
            <span class="fe-readonly-badge">${escapeHtml(t('seReadonlyBadge'))}</span>
            <h4 class="fe-readonly-title">${escapeHtml(kindName)}</h4>
            <p class="fe-readonly-desc">${escapeHtml(t('seReadonlyDesc'))}</p>
          </div>
        </div>
      `;
      return;
    }

    const layoutSectionHtml = `
      <section class="fe-sec">
        <div class="fe-sec-row">
          <span class="fe-sec-label">${escapeHtml(t('seSecLayout'))}</span>
          <select class="fe-select is-pill" data-fe-layout-select>
            ${CONTENT_TEMPLATES.map(
              (tpl) =>
                `<option value="${tpl.type}" ${tpl.type === slide.type ? 'selected' : ''}>${escapeHtml(t(tpl.nameKey))}</option>`
            ).join('')}
          </select>
        </div>
      </section>
    `;

    let fieldsHtml = '';

    if (slide.type === 'cover') {
      const metaArr = Array.isArray(slide.meta) ? slide.meta : [];
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="LESSON 01 · NOUNS">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="3" data-fe-prop="title" data-fe-focus="title" placeholder="*accent*">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="subtitle">${escapeHtml(slide.subtitle || '')}</textarea>
          </label>
        </section>
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecMeta'))}</span>
            <button type="button" class="fe-mini-btn" data-fe-add-meta>${escapeHtml(t('seAddMeta'))}</button>
          </div>
          <div class="fe-stack">
            ${metaArr
              .map(
                (m, mIdx) => `
              <div class="fe-inline-pair">
                <input type="text" class="fe-input" placeholder="Label" data-fe-meta-label="${mIdx}" value="${escapeHtml(m.label || '')}">
                <input type="text" class="fe-input" placeholder="Value" data-fe-meta-val="${mIdx}" value="${escapeHtml(m.value || '')}">
                <button type="button" class="fe-icon-del" data-fe-del-meta="${mIdx}" title="${escapeHtml(t('delete'))}">×</button>
              </div>`
              )
              .join('')}
          </div>
        </section>
      `;
    } else if (slide.type === 'toc') {
      const customItems = Array.isArray(slide.items) && slide.items.length > 0;
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="TABLE OF CONTENTS">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="title" data-fe-focus="title" value="${escapeHtml(slide.title || '')}">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="subtitle" value="${escapeHtml(slide.subtitle || '')}">
          </label>
        </section>
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecToc'))}</span>
            <button type="button" class="fe-mini-btn ${customItems ? 'is-accent' : ''}" data-fe-toggle-toc-mode>
              ${escapeHtml(customItems ? t('seTocAuto') : t('seTocCustom'))}
            </button>
          </div>
          ${
            customItems
              ? `<div class="fe-stack">
                  ${slide.items
                    .map(
                      (it, idx) => `
                    <div class="fe-subcard">
                      <div class="fe-subcard-top">
                        <span class="fe-subcard-num">#${pad2(idx + 1)}</span>
                        <button type="button" class="fe-icon-del" data-fe-del-toc="${idx}" title="${escapeHtml(t('delete'))}">×</button>
                      </div>
                      <input type="text" class="fe-input" data-fe-toc-title="${idx}" value="${escapeHtml(it.title || '')}" placeholder="Title">
                      <div class="fe-inline-pair">
                        <input type="text" class="fe-input" data-fe-toc-chap="${idx}" value="${escapeHtml(it.chapter || '')}" placeholder="Sub">
                        <input type="number" min="1" max="${deck.slides.length}" class="fe-input" data-fe-toc-target="${idx}" value="${Number(it.target || idx + 3)}" title="Slide">
                      </div>
                    </div>`
                    )
                    .join('')}
                  <button type="button" class="fe-mini-btn" data-fe-add-toc>${escapeHtml(t('seAddToc'))}</button>
                </div>`
              : `<p class="fe-hint">${escapeHtml(t('seTocAutoHint'))}</p>`
          }
        </section>
      `;
    } else if (slide.type === 'editorial') {
      const paras = normalizeParagraphs(slide.body);
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
              <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="CORE RULE">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldChapter'))}</span>
              <input type="text" class="fe-input" data-fe-prop="chapterNum" value="${escapeHtml(slide.chapterNum || '')}" placeholder="01">
            </label>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <div class="fe-subhead">
            <span class="fe-label">${escapeHtml(t('seFieldParagraphs', { n: paras.length }))}</span>
            <button type="button" class="fe-mini-btn" data-fe-add-para>${escapeHtml(t('seAddPara'))}</button>
          </div>
          <div class="fe-stack">
            ${paras
              .map(
                (p, pIdx) => `
              <div class="fe-para-row">
                <textarea class="fe-textarea" rows="3" data-fe-para="${pIdx}" placeholder="#${pIdx + 1}">${escapeHtml(p)}</textarea>
                ${
                  paras.length > 1
                    ? `<button type="button" class="fe-icon-del" data-fe-del-para="${pIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecNotes'))}</span>
          </div>
          <input type="text" class="fe-input" data-fe-prop="noteLabel" value="${escapeHtml(slide.noteLabel || '')}" placeholder="${escapeHtml(t('seNoteLabelPh'))}">
          <textarea class="fe-textarea" rows="2" data-fe-prop="note" placeholder="${escapeHtml(t('seNoteBodyPh'))}">${escapeHtml(slide.note || '')}</textarea>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldWatermark'))}</span>
              <select class="fe-select" data-fe-prop="watermarkIcon">
                ${ICON_OPTIONS.map(
                  (ic) =>
                    `<option value="${ic.value}" ${(slide.watermarkIcon || '') === ic.value ? 'selected' : ''}>${escapeHtml(ic.label)}</option>`
                ).join('')}
              </select>
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldTags'))}</span>
              <input type="text" class="fe-input" data-fe-tags value="${escapeHtml(normalizeTagsToText(slide.tags))}" placeholder="Noun, Tip">
            </label>
          </div>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecMedia'))}</span>
          </div>
          ${renderImageDropField({
            label: t('seFieldSideImg'),
            currentFile: slide.sideImage || '',
            focusKey: 'sideImage'
          })}
          ${
            slide.sideImage
              ? `<label class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldSideCaption'))}</span>
                  <input type="text" class="fe-input" data-fe-prop="sideImageCaption" value="${escapeHtml(slide.sideImageCaption || '')}">
                </label>`
              : ''
          }
        </section>
      `;
    } else if (slide.type === 'split') {
      const paras = normalizeParagraphs(slide.body);
      const isLeft = Boolean(slide.reverse);
      const isContain = slide.imageFit === 'contain';
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
              <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldChapter'))}</span>
              <input type="text" class="fe-input" data-fe-prop="chapterNum" value="${escapeHtml(slide.chapterNum || '')}" placeholder="01">
            </label>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <div class="fe-subhead">
            <span class="fe-label">${escapeHtml(t('seFieldParagraphs', { n: paras.length }))}</span>
            <button type="button" class="fe-mini-btn" data-fe-add-para>${escapeHtml(t('seAddPara'))}</button>
          </div>
          <div class="fe-stack">
            ${paras
              .map(
                (p, pIdx) => `
              <div class="fe-para-row">
                <textarea class="fe-textarea" rows="3" data-fe-para="${pIdx}" placeholder="#${pIdx + 1}">${escapeHtml(p)}</textarea>
                ${
                  paras.length > 1
                    ? `<button type="button" class="fe-icon-del" data-fe-del-para="${pIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecMedia'))}</span>
          </div>
          ${renderImageDropField({
            label: t('seFieldMacImg'),
            currentFile: slide.image || '',
            focusKey: 'splitImage'
          })}
          <div class="fe-inline-pair is-2col">
            <div class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldImgPos'))}</span>
              <div class="fe-seg-pill">
                <button type="button" class="fe-seg-opt ${isLeft ? 'is-active' : ''}" data-fe-split-pos="left">${escapeHtml(t('sePosLeft'))}</button>
                <button type="button" class="fe-seg-opt ${!isLeft ? 'is-active' : ''}" data-fe-split-pos="right">${escapeHtml(t('sePosRight'))}</button>
              </div>
            </div>
            <div class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldImgFit'))}</span>
              <div class="fe-seg-pill">
                <button type="button" class="fe-seg-opt ${!isContain ? 'is-active' : ''}" data-fe-img-fit="cover">${escapeHtml(t('seFitCover'))}</button>
                <button type="button" class="fe-seg-opt ${isContain ? 'is-active' : ''}" data-fe-img-fit="contain">${escapeHtml(t('seFitContain'))}</button>
              </div>
            </div>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldMacTitle'))}</span>
              <input type="text" class="fe-input" data-fe-prop="imageTitle" value="${escapeHtml(slide.imageTitle || '')}" placeholder="Preview">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldCaption'))}</span>
              <input type="text" class="fe-input" data-fe-prop="caption" value="${escapeHtml(slide.caption || '')}">
            </label>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTags'))}</span>
            <input type="text" class="fe-input" data-fe-tags value="${escapeHtml(normalizeTagsToText(slide.tags))}">
          </label>
        </section>
      `;
    } else if (slide.type === 'grid') {
      if (!Array.isArray(slide.items)) slide.items = [];
      const cols = slide.columns === 2 || (slide.columns !== 3 && slide.items.length === 2) ? 2 : 3;

      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
              <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}">
            </label>
            <div class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldCols'))}</span>
              <div class="fe-seg-pill">
                <button type="button" class="fe-seg-opt ${cols === 2 ? 'is-active' : ''}" data-fe-cols="2">${escapeHtml(t('seCols2'))}</button>
                <button type="button" class="fe-seg-opt ${cols === 3 ? 'is-active' : ''}" data-fe-cols="3">${escapeHtml(t('seCols3'))}</button>
              </div>
            </div>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="subtitle" value="${escapeHtml(slide.subtitle || '')}">
          </label>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecCards', { n: slide.items.length }))}</span>
            <button type="button" class="fe-mini-btn is-accent" data-fe-add-card>${escapeHtml(t('seAddCard'))}</button>
          </div>
          <div class="fe-stack" data-fe-cards-list>
            ${slide.items
              .map(
                (card, cIdx) => `
              <div class="fe-subcard" draggable="true" data-fe-card-row="${cIdx}" data-fe-focus-wrap="card-${cIdx}">
                <div class="fe-subcard-top">
                  <span class="fe-drag-grip" title="Drag">⋮⋮</span>
                  <span class="fe-subcard-num">#${pad2(cIdx + 1)}</span>
                  <select class="fe-select is-compact" data-fe-card-icon="${cIdx}">
                    ${ICON_OPTIONS.map(
                      (ic) =>
                        `<option value="${ic.value}" ${(card.icon || '') === ic.value ? 'selected' : ''}>${escapeHtml(ic.label)}</option>`
                    ).join('')}
                  </select>
                  ${
                    slide.items.length > 1
                      ? `<button type="button" class="fe-icon-del" data-fe-del-card="${cIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                      : ''
                  }
                </div>
                <div class="fe-inline-pair">
                  <input type="text" class="fe-input" data-fe-card-title="${cIdx}" data-fe-focus="card-${cIdx}" value="${escapeHtml(card.title || '')}" placeholder="Card title">
                  <input type="text" class="fe-input is-ipa" data-fe-card-ipa="${cIdx}" value="${escapeHtml(card.ipa || '')}" placeholder="IPA">
                </div>
                <textarea class="fe-textarea" rows="3" data-fe-card-body="${cIdx}" placeholder="Card body">${escapeHtml(card.body || '')}</textarea>
                <div class="fe-card-img-bar">
                  ${
                    card.image
                      ? `<span class="fe-img-chip" title="${escapeHtml(card.image)}">${escapeHtml(card.image)}</span>
                         <button type="button" class="fe-mini-btn is-danger" data-fe-card-img-clear="${cIdx}">${escapeHtml(t('seRemoveImg'))}</button>`
                      : `<label class="fe-mini-btn">${escapeHtml(t('seCardAddImg'))}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-fe-card-img-input="${cIdx}"></label>`
                  }
                </div>
              </div>`
              )
              .join('')}
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldFootnote'))}</span>
            <input type="text" class="fe-input" data-fe-prop="footnote" value="${escapeHtml(slide.footnote || '')}">
          </label>
        </section>
      `;
    } else if (slide.type === 'compare') {
      if (!Array.isArray(slide.leftItems)) slide.leftItems = [''];
      if (!Array.isArray(slide.rightItems)) slide.rightItems = [''];
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="COMPARISON">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="subtitle" value="${escapeHtml(slide.subtitle || '')}">
          </label>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecLeftCol'))}</span>
            <button type="button" class="fe-mini-btn" data-fe-add-cmp="left">${escapeHtml(t('seAddItem'))}</button>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldBadge'))}</span>
              <input type="text" class="fe-input" data-fe-prop="leftBadge" value="${escapeHtml(slide.leftBadge || '')}" placeholder="AVOID">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldColTitle'))}</span>
              <input type="text" class="fe-input" data-fe-prop="leftTitle" value="${escapeHtml(slide.leftTitle || '')}">
            </label>
          </div>
          <div class="fe-stack">
            ${slide.leftItems
              .map(
                (it, idx) => `
              <div class="fe-para-row">
                <textarea class="fe-textarea" rows="2" data-fe-cmp-side="left" data-fe-cmp-idx="${idx}" placeholder="#${idx + 1}">${escapeHtml(it)}</textarea>
                ${
                  slide.leftItems.length > 1
                    ? `<button type="button" class="fe-icon-del" data-fe-del-cmp="left:${idx}" title="${escapeHtml(t('delete'))}">×</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecRightCol'))}</span>
            <button type="button" class="fe-mini-btn is-accent" data-fe-add-cmp="right">${escapeHtml(t('seAddItem'))}</button>
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldBadge'))}</span>
              <input type="text" class="fe-input" data-fe-prop="rightBadge" value="${escapeHtml(slide.rightBadge || '')}" placeholder="BETTER">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldColTitle'))}</span>
              <input type="text" class="fe-input" data-fe-prop="rightTitle" value="${escapeHtml(slide.rightTitle || '')}">
            </label>
          </div>
          <div class="fe-stack">
            ${slide.rightItems
              .map(
                (it, idx) => `
              <div class="fe-para-row">
                <textarea class="fe-textarea" rows="2" data-fe-cmp-side="right" data-fe-cmp-idx="${idx}" placeholder="#${idx + 1}">${escapeHtml(it)}</textarea>
                ${
                  slide.rightItems.length > 1
                    ? `<button type="button" class="fe-icon-del" data-fe-del-cmp="right:${idx}" title="${escapeHtml(t('delete'))}">×</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldFootnote'))}</span>
            <input type="text" class="fe-input" data-fe-prop="footnote" value="${escapeHtml(slide.footnote || '')}">
          </label>
        </section>
      `;
    } else if (slide.type === 'steps') {
      if (!Array.isArray(slide.steps)) slide.steps = [];
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="FRAMEWORK">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="subtitle" value="${escapeHtml(slide.subtitle || '')}">
          </label>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecSteps', { n: slide.steps.length }))}</span>
            <button type="button" class="fe-mini-btn is-accent" data-fe-add-step>${escapeHtml(t('seAddStep'))}</button>
          </div>
          <div class="fe-stack">
            ${slide.steps
              .map(
                (st, sIdx) => `
              <div class="fe-subcard">
                <div class="fe-subcard-top">
                  <span class="fe-subcard-num">#${pad2(sIdx + 1)}</span>
                  ${
                    slide.steps.length > 1
                      ? `<button type="button" class="fe-icon-del" data-fe-del-step="${sIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                      : ''
                  }
                </div>
                <input type="text" class="fe-input" data-fe-step-title="${sIdx}" value="${escapeHtml(st.title || '')}" placeholder="Step title">
                <textarea class="fe-textarea" rows="2" data-fe-step-body="${sIdx}" placeholder="Step description">${escapeHtml(st.body || '')}</textarea>
              </div>`
              )
              .join('')}
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldFootnote'))}</span>
            <input type="text" class="fe-input" data-fe-prop="footnote" value="${escapeHtml(slide.footnote || '')}">
          </label>
        </section>
      `;
    } else if (slide.type === 'stats') {
      if (!Array.isArray(slide.items)) slide.items = [];
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="KEY METRICS">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSubtitle'))}</span>
            <input type="text" class="fe-input" data-fe-prop="subtitle" value="${escapeHtml(slide.subtitle || '')}">
          </label>
        </section>

        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecStats', { n: slide.items.length }))}</span>
            <button type="button" class="fe-mini-btn is-accent" data-fe-add-stat>${escapeHtml(t('seAddStat'))}</button>
          </div>
          <div class="fe-stack">
            ${slide.items
              .map(
                (stat, stIdx) => `
              <div class="fe-subcard">
                <div class="fe-subcard-top">
                  <span class="fe-subcard-num">#${pad2(stIdx + 1)}</span>
                  ${
                    slide.items.length > 1
                      ? `<button type="button" class="fe-icon-del" data-fe-del-stat="${stIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                      : ''
                  }
                </div>
                <div class="fe-inline-pair is-2col">
                  <label class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldStatVal'))}</span>
                    <input type="text" class="fe-input" data-fe-stat-val="${stIdx}" value="${escapeHtml(stat.value || '')}" placeholder="95%">
                  </label>
                  <label class="fe-field">
                    <span class="fe-label">${escapeHtml(t('seFieldStatLabel'))}</span>
                    <input type="text" class="fe-input" data-fe-stat-label="${stIdx}" value="${escapeHtml(stat.label || '')}" placeholder="Metric">
                  </label>
                </div>
                <label class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seFieldStatDesc'))}</span>
                  <input type="text" class="fe-input" data-fe-stat-desc="${stIdx}" value="${escapeHtml(stat.desc || '')}">
                </label>
              </div>`
              )
              .join('')}
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldFootnote'))}</span>
            <input type="text" class="fe-input" data-fe-prop="footnote" value="${escapeHtml(slide.footnote || '')}">
          </label>
        </section>
      `;
    } else if (slide.type === 'quote') {
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldChapter'))}</span>
            <input type="text" class="fe-input" data-fe-prop="chapter" value="${escapeHtml(slide.chapter || '')}" placeholder="KEY INSIGHT">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldQuote'))}</span>
            <textarea class="fe-textarea" rows="4" data-fe-prop="quote" data-fe-focus="title">${escapeHtml(slide.quote || slide.title || '')}</textarea>
          </label>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldAuthor'))}</span>
              <input type="text" class="fe-input" data-fe-prop="author" value="${escapeHtml(slide.author || '')}">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldRole'))}</span>
              <input type="text" class="fe-input" data-fe-prop="role" value="${escapeHtml(slide.role || '')}">
            </label>
          </div>
        </section>
      `;
    } else if (slide.type === 'closing') {
      if (!Array.isArray(slide.points)) slide.points = [''];
      fieldsHtml = `
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecContent'))}</span>
          </div>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldKicker'))}</span>
            <input type="text" class="fe-input" data-fe-prop="kicker" data-fe-focus="kicker" value="${escapeHtml(slide.kicker || '')}" placeholder="SUMMARY">
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldTitle'))}</span>
            <textarea class="fe-textarea" rows="2" data-fe-prop="title" data-fe-focus="title">${escapeHtml(slide.title || '')}</textarea>
          </label>
          <label class="fe-field">
            <span class="fe-label">${escapeHtml(t('seFieldSummary'))}</span>
            <textarea class="fe-textarea" rows="3" data-fe-prop="summary">${escapeHtml(slide.summary || '')}</textarea>
          </label>
        </section>
        <section class="fe-sec">
          <div class="fe-sec-head">
            <span class="fe-sec-title">${escapeHtml(t('seSecPoints', { n: slide.points.length }))}</span>
            <button type="button" class="fe-mini-btn" data-fe-add-point>${escapeHtml(t('seAddPoint'))}</button>
          </div>
          <div class="fe-stack">
            ${slide.points
              .map(
                (pt, pIdx) => `
              <div class="fe-para-row">
                <textarea class="fe-textarea" rows="2" data-fe-point="${pIdx}" placeholder="#${pIdx + 1}">${escapeHtml(pt)}</textarea>
                ${
                  slide.points.length > 1
                    ? `<button type="button" class="fe-icon-del" data-fe-del-point="${pIdx}" title="${escapeHtml(t('delete'))}">×</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
          <div class="fe-inline-pair is-2col">
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldCta'))}</span>
              <input type="text" class="fe-input" data-fe-prop="cta" value="${escapeHtml(slide.cta || '')}" placeholder="NEXT STEP">
            </label>
            <label class="fe-field">
              <span class="fe-label">${escapeHtml(t('seFieldContact'))}</span>
              <input type="text" class="fe-input" data-fe-prop="contact" value="${escapeHtml(slide.contact || '')}">
            </label>
          </div>
        </section>
      `;
    }

    bodyEl.innerHTML = layoutSectionHtml + fieldsHtml;

    // Track focused text input/textarea for Quick Format Bar
    bodyEl.querySelectorAll('.fe-input, .fe-textarea').forEach((inp) => {
      inp.addEventListener('focus', () => {
        activeFieldEl = inp;
      });
    });

    // Layout switcher
    bodyEl.querySelector('[data-fe-layout-select]')?.addEventListener('change', (e) => {
      convertSlideType(slide, e.target.value);
      recordMutation({ fullDeckChanged: true });
      renderInspectorBody();
    });

    // Direct scalar properties
    bodyEl.querySelectorAll('[data-fe-prop]').forEach((el) => {
      const prop = el.dataset.feProp;
      const evtName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evtName, () => {
        slide[prop] = el.value;
        if (slide.type === 'quote' && prop === 'quote' && 'title' in slide) {
          delete slide.title;
        }
        recordMutation({ typingKey: `${slideIdx}:${prop}`, fullDeckChanged: prop === 'title' || prop === 'quote' });
      });
    });

    // Tags input
    bodyEl.querySelector('[data-fe-tags]')?.addEventListener('input', (e) => {
      slide.tags = parseTextToTags(e.target.value);
      recordMutation({ typingKey: `${slideIdx}:tags` });
    });

    // Cover meta handlers
    bodyEl.querySelector('[data-fe-add-meta]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.meta)) slide.meta = [];
      slide.meta.push({ label: 'LABEL', value: 'Value' });
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-meta-label]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feMetaLabel, 10);
        if (slide.meta?.[idx]) {
          slide.meta[idx].label = inp.value;
          recordMutation({ typingKey: `${slideIdx}:metaL:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-meta-val]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feMetaVal, 10);
        if (slide.meta?.[idx]) {
          slide.meta[idx].value = inp.value;
          recordMutation({ typingKey: `${slideIdx}:metaV:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-del-meta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelMeta, 10);
        if (Array.isArray(slide.meta)) {
          slide.meta.splice(idx, 1);
          recordMutation();
          renderInspectorBody();
        }
      });
    });

    // TOC custom mode & items
    bodyEl.querySelector('[data-fe-toggle-toc-mode]')?.addEventListener('click', () => {
      if (Array.isArray(slide.items) && slide.items.length > 0) {
        delete slide.items;
      } else {
        slide.items = deck.slides
          .map((s, idx) => ({ s, num: idx + 1 }))
          .filter(({ s }) => s.type !== 'cover' && s.type !== 'toc')
          .map(({ s, num }, i) => ({
            number: pad2(i + 1),
            title: stripMarkup(s.title || s.quote || `Slide ${num}`),
            chapter: s.chapter || s.kicker || '',
            target: num
          }));
        if (slide.items.length === 0) {
          slide.items = [{ number: '01', title: 'Introduction', chapter: 'PART 1', target: 1 }];
        }
      }
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelector('[data-fe-add-toc]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.items)) slide.items = [];
      slide.items.push({
        number: pad2(slide.items.length + 1),
        title: 'New section',
        chapter: '',
        target: Math.min(deck.slides.length, slide.items.length + 2)
      });
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-del-toc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelToc, 10);
        slide.items?.splice(idx, 1);
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-toc-title]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feTocTitle, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].title = inp.value;
          recordMutation({ typingKey: `${slideIdx}:tocT:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-toc-chap]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feTocChap, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].chapter = inp.value;
          recordMutation({ typingKey: `${slideIdx}:tocC:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-toc-target]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feTocTarget, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].target = Math.max(1, parseInt(inp.value, 10) || 1);
          recordMutation({ typingKey: `${slideIdx}:tocG:${idx}` });
        }
      });
    });

    // Editorial / Split paragraphs
    bodyEl.querySelector('[data-fe-add-para]')?.addEventListener('click', () => {
      slide.body = [...normalizeParagraphs(slide.body), ''];
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-para]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const idx = parseInt(ta.dataset.fePara, 10);
        const arr = normalizeParagraphs(slide.body);
        arr[idx] = ta.value;
        slide.body = arr;
        recordMutation({ typingKey: `${slideIdx}:para:${idx}` });
      });
    });
    bodyEl.querySelectorAll('[data-fe-del-para]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelPara, 10);
        const arr = normalizeParagraphs(slide.body);
        if (arr.length <= 1) return;
        arr.splice(idx, 1);
        slide.body = arr;
        recordMutation();
        renderInspectorBody();
      });
    });

    // Editorial side image & Split image dropzones
    if (slide.type === 'editorial') {
      bindDropzoneEvents(bodyEl, 'sideImage', (filename) => {
        if (filename) slide.sideImage = filename;
        else delete slide.sideImage;
        recordMutation();
        renderInspectorBody();
      });
    }
    if (slide.type === 'split') {
      bindDropzoneEvents(bodyEl, 'splitImage', (filename) => {
        slide.image = filename;
        if (filename && (!slide.imageTitle || slide.imageTitle === 'Preview')) {
          slide.imageTitle = filename;
        }
        recordMutation();
        renderInspectorBody();
      });
      bodyEl.querySelectorAll('[data-fe-split-pos]').forEach((btn) => {
        btn.addEventListener('click', () => {
          slide.reverse = btn.dataset.feSplitPos === 'left';
          recordMutation();
          renderInspectorBody();
        });
      });
      bodyEl.querySelectorAll('[data-fe-img-fit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          slide.imageFit = btn.dataset.feImgFit === 'contain' ? 'contain' : 'cover';
          recordMutation();
          renderInspectorBody();
        });
      });
    }

    // Grid columns & cards
    bodyEl.querySelectorAll('[data-fe-cols]').forEach((btn) => {
      btn.addEventListener('click', () => {
        slide.columns = parseInt(btn.dataset.feCols, 10) === 2 ? 2 : 3;
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelector('[data-fe-add-card]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.items)) slide.items = [];
      slide.items.push({
        icon: 'bulb',
        title: `Card ${pad2(slide.items.length + 1)}`,
        body: 'Card description.'
      });
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-del-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelCard, 10);
        if (!Array.isArray(slide.items) || slide.items.length <= 1) return;
        slide.items.splice(idx, 1);
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-icon]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const idx = parseInt(sel.dataset.feCardIcon, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].icon = sel.value;
          recordMutation();
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-title]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feCardTitle, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].title = inp.value;
          recordMutation({ typingKey: `${slideIdx}:cTitle:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-ipa]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feCardIpa, 10);
        if (slide.items?.[idx]) {
          if (inp.value.trim()) slide.items[idx].ipa = inp.value;
          else delete slide.items[idx].ipa;
          recordMutation({ typingKey: `${slideIdx}:cIpa:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-body]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const idx = parseInt(ta.dataset.feCardBody, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].body = ta.value;
          recordMutation({ typingKey: `${slideIdx}:cBody:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-img-input]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const idx = parseInt(inp.dataset.feCardImgInput, 10);
        const f = e.target.files?.[0];
        if (f && slide.items?.[idx]) {
          uploadImageFile(f, (filename) => {
            slide.items[idx].image = filename;
            recordMutation();
            renderInspectorBody();
          });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-card-img-clear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feCardImgClear, 10);
        if (slide.items?.[idx]) {
          delete slide.items[idx].image;
          recordMutation();
          renderInspectorBody();
        }
      });
    });

    // Drag & Drop Grid Cards reordering inside Inspector
    const cardsListEl = bodyEl.querySelector('[data-fe-cards-list]');
    cardsListEl?.querySelectorAll('[data-fe-card-row]').forEach((cardRow) => {
      cardRow.addEventListener('dragstart', (e) => {
        if (e.target.closest('input, textarea, select')) {
          e.preventDefault();
          return;
        }
        draggedCardIdx = parseInt(cardRow.dataset.feCardRow, 10);
        cardRow.classList.add('is-dragging-row');
        e.dataTransfer.effectAllowed = 'move';
      });
      cardRow.addEventListener('dragend', () => {
        draggedCardIdx = null;
        cardsListEl.querySelectorAll('[data-fe-card-row]').forEach((r) => r.classList.remove('is-dragging-row', 'is-drop-target'));
      });
      cardRow.addEventListener('dragover', (e) => {
        if (draggedCardIdx === null) return;
        e.preventDefault();
        cardsListEl.querySelectorAll('[data-fe-card-row]').forEach((r) => r.classList.remove('is-drop-target'));
        cardRow.classList.add('is-drop-target');
      });
      cardRow.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetIdx = parseInt(cardRow.dataset.feCardRow, 10);
        if (draggedCardIdx === null || Number.isNaN(targetIdx) || draggedCardIdx === targetIdx) return;
        const [moved] = slide.items.splice(draggedCardIdx, 1);
        slide.items.splice(targetIdx, 0, moved);
        draggedCardIdx = null;
        recordMutation();
        renderInspectorBody();
      });
    });

    // Closing points
    bodyEl.querySelector('[data-fe-add-point]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.points)) slide.points = [];
      slide.points.push('Key takeaway point.');
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-point]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const idx = parseInt(ta.dataset.fePoint, 10);
        if (Array.isArray(slide.points)) {
          slide.points[idx] = ta.value;
          recordMutation({ typingKey: `${slideIdx}:pt:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-del-point]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelPoint, 10);
        if (Array.isArray(slide.points) && slide.points.length > 1) {
          slide.points.splice(idx, 1);
          recordMutation();
          renderInspectorBody();
        }
      });
    });

    // Compare items
    bodyEl.querySelectorAll('[data-fe-add-cmp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.feAddCmp === 'right' ? 'rightItems' : 'leftItems';
        if (!Array.isArray(slide[key])) slide[key] = [];
        slide[key].push('New point here.');
        recordMutation();
        renderInspectorBody();
      });
    });
    bodyEl.querySelectorAll('[data-fe-cmp-side]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const key = ta.dataset.feCmpSide === 'right' ? 'rightItems' : 'leftItems';
        const idx = parseInt(ta.dataset.feCmpIdx, 10);
        if (Array.isArray(slide[key])) {
          slide[key][idx] = ta.value;
          recordMutation({ typingKey: `${slideIdx}:${key}:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-del-cmp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [side, rawIdx] = String(btn.dataset.feDelCmp || '').split(':');
        const key = side === 'right' ? 'rightItems' : 'leftItems';
        const idx = parseInt(rawIdx, 10);
        if (Array.isArray(slide[key]) && slide[key].length > 1) {
          slide[key].splice(idx, 1);
          recordMutation();
          renderInspectorBody();
        }
      });
    });

    // Steps items
    bodyEl.querySelector('[data-fe-add-step]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.steps)) slide.steps = [];
      slide.steps.push({ title: `Step ${slide.steps.length + 1}`, body: 'Step description.' });
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-del-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelStep, 10);
        if (Array.isArray(slide.steps) && slide.steps.length > 1) {
          slide.steps.splice(idx, 1);
          recordMutation();
          renderInspectorBody();
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-step-title]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feStepTitle, 10);
        if (slide.steps?.[idx]) {
          slide.steps[idx].title = inp.value;
          recordMutation({ typingKey: `${slideIdx}:stepT:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-step-body]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const idx = parseInt(ta.dataset.feStepBody, 10);
        if (slide.steps?.[idx]) {
          slide.steps[idx].body = ta.value;
          recordMutation({ typingKey: `${slideIdx}:stepB:${idx}` });
        }
      });
    });

    // Stats items
    bodyEl.querySelector('[data-fe-add-stat]')?.addEventListener('click', () => {
      if (!Array.isArray(slide.items)) slide.items = [];
      slide.items.push({ value: '100%', label: 'New Metric', desc: 'Short description.' });
      recordMutation();
      renderInspectorBody();
    });
    bodyEl.querySelectorAll('[data-fe-del-stat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.feDelStat, 10);
        if (Array.isArray(slide.items) && slide.items.length > 1) {
          slide.items.splice(idx, 1);
          recordMutation();
          renderInspectorBody();
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-stat-val]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feStatVal, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].value = inp.value;
          recordMutation({ typingKey: `${slideIdx}:stV:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-stat-label]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feStatLabel, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].label = inp.value;
          recordMutation({ typingKey: `${slideIdx}:stL:${idx}` });
        }
      });
    });
    bodyEl.querySelectorAll('[data-fe-stat-desc]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.feStatDesc, 10);
        if (slide.items?.[idx]) {
          slide.items[idx].desc = inp.value;
          recordMutation({ typingKey: `${slideIdx}:stD:${idx}` });
        }
      });
    });
  }

  function renderEditTab() {
    const bodySlot = hostEl.querySelector('[data-fe-tab-panel]');
    if (!bodySlot) return;
    const curIdx = getCurrentIndex() - 1;

    bodySlot.innerHTML = `
      <div class="fe-slide-bar">
        <span class="fe-slide-pos" data-fe-slide-pos>${escapeHtml(t('seSlidePos', { cur: pad2(curIdx + 1), tot: pad2(deck.slides.length) }))}</span>
        <div class="fe-slide-actions">
          <button type="button" class="fe-ghost-icon" data-fe-action="move-prev" title="${escapeHtml(t('seMovePrevTitle'))}" ${curIdx <= 0 ? 'disabled' : ''}>${SVG_ICONS.arrowLeft}</button>
          <button type="button" class="fe-ghost-icon" data-fe-action="move-next" title="${escapeHtml(t('seMoveNextTitle'))}" ${curIdx >= deck.slides.length - 1 ? 'disabled' : ''}>${SVG_ICONS.arrowRight}</button>
          <button type="button" class="fe-ghost-icon is-danger" data-fe-action="delete-slide" title="${escapeHtml(t('seDeleteSlideTitle'))}" ${deck.slides.length <= 1 ? 'disabled' : ''}>${SVG_ICONS.trash}</button>
        </div>
      </div>

      <div class="fe-fmt-row" data-fe-fmt-row role="toolbar" aria-label="${escapeHtml(t('seFormatLabel'))}">
        <span class="fe-fmt-label">${escapeHtml(t('seFormatLabel'))}</span>
        <div class="fe-seg-pill fe-fmt-pill">
          <button type="button" class="fe-seg-opt" data-fe-fmt="bold" title="**text**"><strong>B</strong></button>
          <button type="button" class="fe-seg-opt" data-fe-fmt="italic" title="*text*"><em>I</em></button>
          <button type="button" class="fe-seg-opt" data-fe-fmt="highlight" title="==text==">HL</button>
        </div>
      </div>

      <div class="fe-inspector-body" data-fe-inspector-body></div>
    `;

    bodySlot.querySelector('[data-fe-action="move-prev"]')?.addEventListener('click', () => {
      const idx = getCurrentIndex() - 1;
      moveSlide(idx, idx - 1);
    });
    bodySlot.querySelector('[data-fe-action="move-next"]')?.addEventListener('click', () => {
      const idx = getCurrentIndex() - 1;
      moveSlide(idx, idx + 1);
    });
    bodySlot.querySelector('[data-fe-action="delete-slide"]')?.addEventListener('click', () => {
      deleteCurrentSlide();
    });
    bodySlot.querySelectorAll('[data-fe-fmt]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        applyQuickFormat(btn.dataset.feFmt);
      });
    });

    renderInspectorBody();
    syncHeaderUi();
  }

  function renderDock() {
    hostEl.innerHTML = `
      <aside class="fe-dock" aria-label="Slide Studio">
        <div class="fe-dock-head">
          <div class="fe-head-icons">
            <button type="button" class="fe-icon-btn" data-fe-action="undo" title="${escapeHtml(t('seUndoTitle'))}" ${undoStack.length <= 1 ? 'disabled' : ''}>${SVG_ICONS.undo}</button>
            <button type="button" class="fe-icon-btn" data-fe-action="redo" title="${escapeHtml(t('seRedoTitle'))}" ${redoStack.length === 0 ? 'disabled' : ''}>${SVG_ICONS.redo}</button>
            <button type="button" class="fe-icon-btn ${deckMetaOpen ? 'is-active' : ''}" data-fe-action="toggle-deck-meta" title="${escapeHtml(t('seDeckSettingsTitle'))}">${SVG_ICONS.settings}</button>
            <button type="button" class="fe-icon-btn" data-fe-action="close-editor" title="${escapeHtml(t('seCloseTitle'))}">${SVG_ICONS.close}</button>
          </div>
          <button type="button" class="fe-save-btn ${isDirty ? 'is-dirty' : ''}" data-fe-action="save" title="${escapeHtml(t('seSaveTitle'))}">
            ${escapeHtml(getSaveButtonLabel())}
          </button>
        </div>

        ${
          deckMetaOpen
            ? `<div class="fe-deck-drawer">
                <label class="fe-field">
                  <span class="fe-label">${escapeHtml(t('seDeckTitleLabel'))}</span>
                  <input type="text" class="fe-input" data-fe-deck-title value="${escapeHtml(deck.title || '')}">
                </label>
              </div>`
            : ''
        }

        <div class="fe-tabs-wrap">
          <div class="fe-tabs-track" role="tablist">
            <button type="button" role="tab" class="fe-tab-btn ${activeTab === 'edit' ? 'is-active' : ''}" aria-selected="${activeTab === 'edit'}" data-fe-tab="edit">
              ${escapeHtml(t('seTabEdit'))}
            </button>
            <button type="button" role="tab" class="fe-tab-btn ${activeTab === 'add' ? 'is-active' : ''}" aria-selected="${activeTab === 'add'}" data-fe-tab="add">
              ${escapeHtml(t('seTabAdd'))}
            </button>
          </div>
        </div>

        <div data-fe-ext-banner hidden></div>

        <div class="fe-dock-content" data-fe-tab-panel></div>
      </aside>

      <div class="fe-toast" data-fe-toast role="status" aria-live="polite"></div>
    `;

    hostEl.querySelector('[data-fe-action="close-editor"]')?.addEventListener('click', () => {
      setOpen(false);
    });
    hostEl.querySelector('[data-fe-action="undo"]')?.addEventListener('click', () => undo());
    hostEl.querySelector('[data-fe-action="redo"]')?.addEventListener('click', () => redo());
    hostEl.querySelector('[data-fe-action="save"]')?.addEventListener('click', () => saveDeckToDisk());
    hostEl.querySelector('[data-fe-action="toggle-deck-meta"]')?.addEventListener('click', () => {
      deckMetaOpen = !deckMetaOpen;
      renderDock();
      if (deckMetaOpen) {
        hostEl.querySelector('[data-fe-deck-title]')?.focus();
      }
    });

    hostEl.querySelector('[data-fe-deck-title]')?.addEventListener('input', (e) => {
      deck.title = e.target.value;
      recordMutation({ typingKey: 'deck:title', fullDeckChanged: true });
    });

    hostEl.querySelectorAll('[data-fe-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.feTab === 'add' ? 'add' : 'edit';
        if (nextTab === 'edit') {
          pendingInsertIdx = null;
        }
        activeTab = nextTab;
        renderDock();
      });
    });

    renderExternalBanner();
    if (activeTab === 'add') {
      renderAddSlideTab();
    } else {
      renderEditTab();
    }
    syncHeaderUi();
    requestAnimationFrame(syncDockBounds);
  }

  function focusInspectorField(focusKey) {
    if (!isOpen) return;
    if (activeTab !== 'edit') {
      activeTab = 'edit';
      renderDock();
    }
    const targetInput = hostEl.querySelector(`[data-fe-focus="${focusKey}"]`);
    const targetWrap = hostEl.querySelector(`[data-fe-focus-wrap="${focusKey}"]`);
    if (targetWrap) {
      targetWrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      targetWrap.classList.remove('fe-pulse-highlight');
      void targetWrap.offsetWidth;
      targetWrap.classList.add('fe-pulse-highlight');
    }
    if (targetInput) {
      targetInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      targetInput.focus({ preventScroll: true });
    }
  }

  // Bind click-to-focus and direct drag-drop image upload on the live 16:9 slide stage
  function bindStageInteractions() {
    const stageEl = getStageEl?.();
    if (!stageEl || stageEl.dataset.feStageBound === '1') return;
    stageEl.dataset.feStageBound = '1';

    stageEl.addEventListener('click', (e) => {
      if (!isOpen) return;
      const slide = deck.slides[getCurrentIndex() - 1];
      if (!slide || !EDITABLE_TYPES.has(slide.type) || slide.type === 'canvas') return;
      if (e.target.closest('.ex-mono.has-reveal, [data-wb-idx], .is-wb-dropped, .kicker-reset-btn, [data-goto], .slide-footer, .slide-header')) {
        return;
      }

      if (e.target.closest('.kicker')) {
        focusInspectorField('kicker');
        return;
      }
      if (e.target.closest('.cover-title, .editorial-title, .split-title, .grid-title, .compare-title, .steps-title, .stats-title, .toc-title, .closing-title, .quote-text')) {
        focusInspectorField('title');
        return;
      }
      const gridCard = e.target.closest('.grid-card');
      if (gridCard) {
        const allCards = Array.from(stageEl.querySelectorAll('.grid-card'));
        const idx = allCards.indexOf(gridCard);
        if (idx >= 0) focusInspectorField(`card-${idx}`);
        return;
      }
      if (e.target.closest('.mac-window')) {
        focusInspectorField('splitImage');
        return;
      }
      if (e.target.closest('.tilted-frame')) {
        focusInspectorField('sideImage');
      }
    });

    stageEl.addEventListener('dragover', (e) => {
      if (!isOpen) return;
      const slide = deck.slides[getCurrentIndex() - 1];
      if (!slide || !EDITABLE_TYPES.has(slide.type) || slide.type === 'canvas') return;
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        stageEl.classList.add('fe-stage-dragover');
      }
    });

    stageEl.addEventListener('dragleave', (e) => {
      if (!stageEl.contains(e.relatedTarget)) {
        stageEl.classList.remove('fe-stage-dragover');
      }
    });

    stageEl.addEventListener('drop', (e) => {
      stageEl.classList.remove('fe-stage-dragover');
      if (!isOpen) return;
      const slide = deck.slides[getCurrentIndex() - 1];
      if (!slide || !EDITABLE_TYPES.has(slide.type) || slide.type === 'canvas') return;
      const f = e.dataTransfer?.files?.[0];
      if (!f || !ALLOWED_IMAGE_MIME.has(String(f.type || '').toLowerCase())) return;
      e.preventDefault();

      const droppedCard = e.target.closest('.grid-card');
      if (slide.type === 'grid' && droppedCard) {
        const allCards = Array.from(stageEl.querySelectorAll('.grid-card'));
        const cIdx = allCards.indexOf(droppedCard);
        if (cIdx >= 0 && slide.items?.[cIdx]) {
          uploadImageFile(f, (filename) => {
            slide.items[cIdx].image = filename;
            recordMutation();
            if (activeTab === 'edit') renderInspectorBody();
          });
          return;
        }
      }

      if (slide.type === 'split') {
        uploadImageFile(f, (filename) => {
          slide.image = filename;
          if (!slide.imageTitle || slide.imageTitle === 'Preview') slide.imageTitle = filename;
          recordMutation();
          if (activeTab === 'edit') renderInspectorBody();
        });
        return;
      }

      if (slide.type === 'editorial') {
        uploadImageFile(f, (filename) => {
          slide.sideImage = filename;
          recordMutation();
          if (activeTab === 'edit') renderInspectorBody();
        });
      }
    });
  }

  function handleGlobalKeydown(e) {
    if (!isOpen) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      saveDeckToDisk();
      return;
    }
    const inField =
      e.target &&
      (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);
    if (!inField && mod && !e.altKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (!inField && mod && !e.altKey && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      e.stopPropagation();
      redo();
      return;
    }

    const curSlide = deck.slides[getCurrentIndex() - 1];
    if (!inField && curSlide?.type === 'canvas' && selectedCanvasElId) {
      const elements = Array.isArray(curSlide.elements) ? curSlide.elements : [];
      const selIdx = elements.findIndex((item) => item.id === selectedCanvasElId);
      if (selIdx < 0) return;
      const selEl = elements[selIdx];

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        elements.splice(selIdx, 1);
        selectedCanvasElId = null;
        recordMutation();
        renderInspectorBody();
        return;
      }
      if (mod && !e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        e.stopPropagation();
        const clone = deepClone(selEl);
        clone.id = `cv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        clone.x = Math.min(92, Number(clone.x || 0) + 2.5);
        clone.y = Math.min(92, Number(clone.y || 0) + 2.5);
        elements.splice(selIdx + 1, 0, clone);
        selectedCanvasElId = clone.id;
        recordMutation();
        renderInspectorBody();
        showToast(t('seToastDuplicated'));
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        selectedCanvasElId = null;
        renderInspectorBody();
        canvasEditor.syncOverlay();
        return;
      }
      const step = e.shiftKey ? 0.5 : 1.5;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'ArrowLeft') selEl.x = Math.round((Number(selEl.x || 0) - step) * 10) / 10;
        if (e.key === 'ArrowRight') selEl.x = Math.round((Number(selEl.x || 0) + step) * 10) / 10;
        if (e.key === 'ArrowUp') selEl.y = Math.round((Number(selEl.y || 0) - step) * 10) / 10;
        if (e.key === 'ArrowDown') selEl.y = Math.round((Number(selEl.y || 0) + step) * 10) / 10;
        recordMutation({ typingKey: `nudge:${selEl.id}` });
        renderInspectorBody();
      }
    }
  }

  const unsubLang = onLangChange(() => {
    if (isOpen) renderDock();
  });

  window.addEventListener('keydown', handleGlobalKeydown, true);
  window.addEventListener('resize', handleWindowResize);

  function setOpen(nextOpen) {
    const target = Boolean(nextOpen);
    if (isOpen === target) return;
    isOpen = target;
    hostEl.hidden = !isOpen;
    document.body.classList.toggle('is-editor-open', isOpen);
    onOpenChange?.(isOpen);
    if (isOpen) {
      bindStageInteractions();
      renderDock();
      requestAnimationFrame(syncDockBounds);
      requestAnimationFrame(() => canvasEditor.syncOverlay());
    } else {
      pendingInsertIdx = null;
      selectedCanvasElId = null;
      canvasEditor.syncOverlay();
    }
  }

  function refreshForSlideChange() {
    bindStageInteractions();
    selectedCanvasElId = null;
    if (!isOpen) {
      canvasEditor.syncOverlay();
      return;
    }
    syncHeaderUi();
    if (activeTab === 'add') {
      const posTextEl = hostEl.querySelector('.fe-add-pos-text');
      if (posTextEl && pendingInsertIdx === null) {
        posTextEl.textContent = t('seInsertAfterHint', { n: pad2(getCurrentIndex()) });
      }
    } else {
      renderInspectorBody();
    }
    requestAnimationFrame(syncDockBounds);
    requestAnimationFrame(() => canvasEditor.syncOverlay());
  }

  function destroy() {
    if (toastTimer) clearTimeout(toastTimer);
    unsubLang();
    canvasEditor.destroy();
    window.removeEventListener('keydown', handleGlobalKeydown, true);
    window.removeEventListener('resize', handleWindowResize);
    if (import.meta.hot) {
      import.meta.hot.off?.('deck-external-update', handleExternalWsUpdate);
    }
    document.body.classList.remove('is-editor-open');
    hostEl.remove();
  }

  return {
    isOpen: () => isOpen,
    isDirty: () => isDirty,
    setOpen,
    toggle: () => setOpen(!isOpen),
    save: saveDeckToDisk,
    undo,
    redo,
    insertSlideAt,
    openAddSlideAt,
    moveSlide,
    deleteCurrentSlide,
    refreshForSlideChange,
    bindStageInteractions,
    syncDockBounds,
    destroy
  };
}
