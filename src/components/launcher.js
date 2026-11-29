import { escapeHtml } from '../lib/markdown.js';
import { BRAND_CONFIG } from '../lib/brand.js';
import { getCustomRootFolders, getPublicDecks, getRootFolderMeta, getSubfolders } from '../lib/decks.js';
import { getAllCourseBooks, fetchAllCourseBooks } from '../lib/books.js';
import { getAllBoards, fetchAllBoards, formatBoardDate } from '../lib/boards.js';
import { getAllNotes, fetchAllNotes, formatNoteDate } from '../lib/notes.js';
import { getLang, onLangChange, renderLangToggleButton, t, toggleLang } from '../lib/i18n.js';
import { THEMES, applyGrid, applyTheme, getLogoForTheme, getSavedGrid, getSavedTheme, getThemeInfo } from '../lib/themes.js';
import { createDashboardWidgets } from './dashboardWidgets.js';

const ITEMS_PER_PAGE = 8; // 4 columns x 2 rows (4x2)
const PINNED_STORAGE_KEY = 'dk-studio-pinned-folders';
const DEFAULT_PINNED_IDS = ['lesson-decks', 'test-decks', 'course-books', 'whiteboards'];

const FOLDER_ICONS = [
  {
    id: 'folder',
    label: 'Folder',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M2.5 5.4A1.9 1.9 0 0 1 4.4 3.5h3.5l1.6 1.8h6.1a1.9 1.9 0 0 1 1.9 1.9v7.4a1.9 1.9 0 0 1-1.9 1.9H4.4a1.9 1.9 0 0 1-1.9-1.9V5.4Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'book',
    label: 'Book',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M3.5 4.6A2.1 2.1 0 0 1 5.6 2.5h10.9v13.8H5.6a2.1 2.1 0 0 0-2.1 2.1V4.6Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3.5 16.3A2.1 2.1 0 0 1 5.6 14.2h10.9" stroke="currentColor" stroke-width="1.5"/></svg>'
  },
  {
    id: 'bulb',
    label: 'Bulb',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M7.5 14.8h5M8.2 17.3h3.6M10 2.5a5 5 0 0 0-3.2 8.9c.55.46.92 1.1 1 1.8h4.4c.08-.7.45-1.34 1-1.8A5 5 0 0 0 10 2.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'layers',
    label: 'Layers',
    svg: '<svg viewBox="0 0 20 20" fill="none"><polygon points="10,2.8 17.2,6.8 10,10.8 2.8,6.8" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M2.8 10.6 10 14.6l7.2-4M2.8 14.2 10 18.2l7.2-4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'doc',
    label: 'Document',
    svg: '<svg viewBox="0 0 20 20" fill="none"><rect x="4" y="2.8" width="12" height="14.4" rx="2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5"/><path d="M7 7.5h6M7 10.6h6M7 13.7h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'
  },
  {
    id: 'board',
    label: 'Board',
    svg: '<svg viewBox="0 0 20 20" fill="none"><rect x="2.6" y="3.5" width="14.8" height="11" rx="2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5"/><path d="M7 17.2h6M10 14.5v2.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
  },
  {
    id: 'target',
    label: 'Target',
    svg: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.4"/><circle cx="10" cy="10" r="1.2" fill="currentColor"/></svg>'
  },
  {
    id: 'spark',
    label: 'Spark',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M10 2.5 11.9 8.1 17.5 10l-5.6 1.9L10 17.5l-1.9-5.6L2.5 10l5.6-1.9L10 2.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'pen',
    label: 'Pen',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M13.8 3.2a1.8 1.8 0 0 1 2.5 2.5L6.5 15.5l-3.4.9.9-3.4 9.8-9.8Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'mic',
    label: 'Mic',
    svg: '<svg viewBox="0 0 20 20" fill="none"><rect x="7.5" y="2.8" width="5" height="8.8" rx="2.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.45"/><path d="M4.8 9.6a5.2 5.2 0 0 0 10.4 0M10 14.8v2.7M7.2 17.5h5.6" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>'
  },
  {
    id: 'chart',
    label: 'Chart',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="M4 16V10M8.5 16V6.2M13 16V8.5M17 16H3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  },
  {
    id: 'star',
    label: 'Star',
    svg: '<svg viewBox="0 0 20 20" fill="none"><path d="m10 2.7 2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L10 2.7Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>'
  }
];

const FOLDER_ICON_BY_ID = Object.fromEntries(FOLDER_ICONS.map((ic) => [ic.id, ic.svg]));

const DASH_SVG = {
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.3"/><path d="M10.3 10.3 13.5 13.5"/></svg>',
  home: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.8 8 2.4l5.5 4.4v6.2a.9.9 0 0 1-.9.9H9.8V9.6H6.2v4.3H3.4a.9.9 0 0 1-.9-.9V6.8Z"/></svg>',
  fileOpen: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.3H4.3a1 1 0 0 0-1 1v9.4a1 1 0 0 0 1 1h7.4a1 1 0 0 0 1-1V5.5L9.5 2.3Z"/><path d="M9.5 2.3v3.2h3.2"/></svg>',
  palette: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.6"/><circle cx="6" cy="6.2" r=".8" fill="currentColor"/><circle cx="9.8" cy="5.8" r=".8" fill="currentColor"/><circle cx="10.4" cy="9" r=".8" fill="currentColor"/><circle cx="6.8" cy="10.3" r=".9" fill="currentColor"/></svg>',
  chevron: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4.2 10 8l-4 3.8"/></svg>',
  clock: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="9" cy="9" r="6.8"/><path d="M9 5.2v4l2.7 1.6"/></svg>',
  decks: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2.4" y="3.6" width="13.2" height="9.4" rx="1.8"/><path d="M5.2 15h7.6" stroke-linecap="round"/></svg>',
  docs: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5H5a1.3 1.3 0 0 0-1.3 1.3v10.4A1.3 1.3 0 0 0 5 15.5h8a1.3 1.3 0 0 0 1.3-1.3V6.3l-3.8-3.8Z"/><path d="M10.5 2.5v3.8h3.8"/></svg>',
  plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg>',
  classes: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5.5" r="2.2"/><path d="M2.2 13a3.8 3.8 0 0 1 7.6 0"/><circle cx="11.4" cy="6.2" r="1.7"/><path d="M10.7 13h3.1a2.7 2.7 0 0 0-3-2.7"/></svg>',
  pin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 2.8h5.6l-.8 4.2 2 2.2H4l2-2.2-.8-4.2Z"/><path d="M8 9.2v4.3"/></svg>',
  apollo: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M9 2.2 10.6 6.8 15.2 8.4l-4.6 1.6L9 14.6l-1.6-4.6L2.8 8.4l4.6-1.6L9 2.2Z"/><circle cx="14.2" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>'
};

function getStableToneIndex(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 4;
}

export function mountLauncher(rootEl, { onOpenDeck, onOpenBook, onOpenLocalPdf, onOpenBoard, onOpenNote, onOpenClasses, apolloCopilot = null }) {
  document.body.className = 'paper-grid mode-launcher';
  document.title = `${t('launcherTitle')} - ${BRAND_CONFIG.pageTitleSuffix}`;

  let activeTheme = applyTheme(getSavedTheme('du-kich'));
  let gridOn = applyGrid(getSavedGrid(true));
  let openFolder = null; // null = All tab
  let openSubfolder = null;
  let expandedTreeId = null;
  let searchQuery = '';
  let allTabPage = 1;
  let searchPage = 1;
  let mobileSidebarOpen = false;

  let createModalOpen = false;
  let createError = '';
  let createBusy = false;
  let createDeckTarget = null;
  let createDeckError = '';
  let createDeckBusy = false;
  let createNoteOpen = false;
  let createNoteError = '';
  let createNoteBusy = false;
  let createBoardOpen = false;
  let createBoardError = '';
  let createBoardBusy = false;
  let uploadingDocs = false;
  let uploadStatusText = '';
  let renameTarget = null;
  let renameError = '';
  let renameBusy = false;

  const folderPages = {
    'slide-decks': 1,
    'lesson-decks': 1,
    'test-decks': 1,
    'course-books': 1,
    whiteboards: 1,
    notes: 1
  };
  const subfolderPages = {};

  function mapDeckItems(decks, kindLabel) {
    return decks.map((deck, idx) => {
      const themeInfo = getThemeInfo(deck.defaultTheme);
      return {
        kind: 'slide',
        id: deck.slug,
        relDir: deck.relDir,
        title: deck.title,
        sub: deck.subtitle || '',
        pill: String(idx + 1).padStart(2, '0'),
        cat: kindLabel,
        badge: `${kindLabel} · ${String(idx + 1).padStart(2, '0')}`,
        meta: `${String(deck.slides.length).padStart(2, '0')} slides`,
        href: `?deck=${encodeURIComponent(deck.slug)}#1`,
        dotA: themeInfo.emphasis,
        dotB: themeInfo.accent
      };
    });
  }

  function buildFolderEntry(id, num, title, sub, kindLabel, isCustom = false, icon = '') {
    const subs = getSubfolders(id).map((sf) => ({
      ...sf,
      items: mapDeckItems(sf.decks, sf.code || kindLabel)
    }));
    const directItems = mapDeckItems(getPublicDecks(id, null), kindLabel);
    if (!folderPages[id]) folderPages[id] = 1;
    return {
      id,
      num,
      title,
      sub,
      icon,
      isCustom,
      unit: subs.length > 0 ? 'nhóm' : 'decks',
      items: directItems,
      subfolders: subs
    };
  }

  function mapCourseBookItems(books) {
    return books.map((book) => {
      const srcFmt = (book.sourceFormat || book.format || 'pdf').toLowerCase();
      const isWord = srcFmt === 'docx';
      const isPpt = srcFmt === 'pptx' || srcFmt === 'ppt';
      const fmtPill = isWord ? 'DOCX' : isPpt ? 'PPTX' : 'PDF';
      return {
        kind: 'pdf',
        id: book.id,
        title: book.title,
        sub: '',
        pill: fmtPill,
        cat: isWord ? 'WORD' : isPpt ? 'SLIDE' : book.level || 'DOCS',
        badge: isWord ? 'DOCX · WORD' : isPpt ? 'PPTX · SLIDE' : `PDF · ${book.level}`,
        meta: book.type,
        href: `?book=${encodeURIComponent(book.id)}#1`,
        dotA: isWord ? '#1D4ED8' : isPpt ? '#C2410C' : '#00338D',
        dotB: isWord ? '#3B82F6' : isPpt ? '#F97316' : '#C60C30',
        isCustomPdf: Boolean(book.isCustom)
      };
    });
  }

  function mapBoardItems(boards) {
    return boards.map((board) => {
      const dateStr = formatBoardDate(board.updatedAt || board.createdAt);
      return {
        kind: 'board',
        id: board.slug,
        title: board.title,
        sub: board.subtitle || '',
        pill: 'BOARD',
        cat: 'CANVAS',
        badge: 'BOARD · CANVAS',
        meta: dateStr || board.subtitle || 'Whiteboard',
        href: `?board=${encodeURIComponent(board.slug)}`,
        dotA: 'var(--tool-folder-accent)',
        dotB: 'var(--accent)',
        isBoard: true
      };
    });
  }

  function mapNoteItems(notes) {
    return notes.map((note) => {
      const dateStr = formatNoteDate(note.updatedAt || note.createdAt);
      const pgCnt = Number(note.pageCount) || 1;
      return {
        kind: 'note',
        id: note.slug,
        title: note.title,
        sub: note.subtitle || '',
        pill: 'NOTE',
        cat: `${pgCnt} A4`,
        badge: `NOTE · ${pgCnt} A4`,
        meta: dateStr ? `${pgCnt} A4 · ${dateStr}` : `${pgCnt} A4`,
        href: `?note=${encodeURIComponent(note.slug)}#1`,
        dotA: '#0EA5E9',
        dotB: '#2563EB',
        isNote: true
      };
    });
  }

  function resolveBuiltInMeta(id, fallbackTitle, fallbackSub, fallbackIcon) {
    const meta = getRootFolderMeta(id);
    return {
      title: meta?.title || fallbackTitle,
      sub: meta && meta.sub !== '' ? meta.sub : fallbackSub,
      icon: meta?.icon || fallbackIcon
    };
  }

  const courseBookItems = mapCourseBookItems(getAllCourseBooks());
  const boardItems = mapBoardItems(getAllBoards());
  const noteItems = mapNoteItems(getAllNotes());

  const customFolders = getCustomRootFolders().map((cf, idx) =>
    buildFolderEntry(
      cf.id,
      String(idx + 5).padStart(2, '0'),
      cf.title,
      cf.sub || 'Custom Folder',
      cf.title.slice(0, 6).toUpperCase(),
      true,
      cf.icon || 'folder'
    )
  );

  const mTips = resolveBuiltInMeta('slide-decks', 'Tips Deck', 'Tips & Chia sẻ', 'bulb');
  const mLesson = resolveBuiltInMeta('lesson-decks', 'Lesson Deck', 'Bài học chính quy', 'book');
  const mTest = resolveBuiltInMeta('test-decks', 'Test Deck', 'Bài tập & Reading', 'target');
  const mDocs = resolveBuiltInMeta('course-books', 'Documents', 'PDF · Word · Presentation', 'doc');
  const mBoards = resolveBuiltInMeta('whiteboards', 'Whiteboard', 'Infinite Canvas · Bảng vẽ', 'board');
  const mNotes = resolveBuiltInMeta('notes', 'Notes', 'A4 Word Editor · Take Notes', 'pen');

  const FOLDERS = [
    buildFolderEntry('slide-decks', '01', mTips.title, mTips.sub, 'TIPS', false, mTips.icon),
    buildFolderEntry('lesson-decks', '02', mLesson.title, mLesson.sub, 'LESSON', false, mLesson.icon),
    buildFolderEntry('test-decks', '03', mTest.title, mTest.sub, 'TEST', false, mTest.icon),
    {
      id: 'course-books',
      num: 'Docs',
      title: mDocs.title,
      sub: mDocs.sub,
      icon: mDocs.icon,
      isCustom: false,
      isToolFolder: true,
      pinnedSlot: 'docs',
      unit: 'files',
      items: courseBookItems,
      subfolders: []
    },
    {
      id: 'whiteboards',
      num: 'Board',
      title: mBoards.title,
      sub: mBoards.sub,
      icon: mBoards.icon,
      isCustom: false,
      isToolFolder: true,
      pinnedSlot: 'whiteboard',
      unit: 'boards',
      items: boardItems,
      subfolders: []
    },
    {
      id: 'notes',
      num: 'Notes',
      title: mNotes.title,
      sub: mNotes.sub,
      icon: mNotes.icon,
      isCustom: false,
      isToolFolder: true,
      pinnedSlot: 'notes',
      unit: 'notes',
      items: noteItems,
      subfolders: []
    },
    ...customFolders
  ];

  function loadPinnedIds() {
    const validIds = new Set(FOLDERS.map((f) => f.id));
    try {
      const raw = JSON.parse(localStorage.getItem(PINNED_STORAGE_KEY) || 'null');
      if (Array.isArray(raw)) {
        const cleaned = raw.filter((id) => validIds.has(id)).slice(0, 4);
        if (cleaned.length > 0 || raw.length === 0) return cleaned;
      }
    } catch {}
    return DEFAULT_PINNED_IDS.filter((id) => validIds.has(id)).slice(0, 4);
  }

  let pinnedIds = loadPinnedIds();

  function savePinnedIds() {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedIds.slice(0, 4)));
    } catch {}
  }

  function togglePinFolder(folderId) {
    const idx = pinnedIds.indexOf(folderId);
    if (idx >= 0) {
      pinnedIds.splice(idx, 1);
    } else {
      if (pinnedIds.length >= 4) {
        window.alert(t('dashPinLimit'));
        return;
      }
      pinnedIds.push(folderId);
    }
    savePinnedIds();
    syncSidebarTreeClasses();
    renderWorkspace();
  }

  function resolveToolFolderDisplay(folder) {
    if (folder.id === 'course-books') {
      const meta = getRootFolderMeta('course-books');
      return {
        title: meta?.title || t('docsFolderTitle'),
        sub: meta && meta.sub !== '' ? meta.sub : t('docsFolderSub'),
        unit: t('unitFiles')
      };
    }
    if (folder.id === 'whiteboards') {
      const meta = getRootFolderMeta('whiteboards');
      return {
        title: meta?.title || t('boardFolderTitle'),
        sub: meta && meta.sub !== '' ? meta.sub : t('boardFolderSub'),
        unit: t('unitBoards')
      };
    }
    if (folder.id === 'notes') {
      const meta = getRootFolderMeta('notes');
      return {
        title: meta?.title || t('notesFolderTitle'),
        sub: meta && meta.sub !== '' ? meta.sub : t('notesFolderSub'),
        unit: t('unitNotes')
      };
    }
    return {
      title: folder.title,
      sub: folder.sub,
      unit: folder.subfolders?.length > 0 ? t('unitGroups') : t('unitDecks')
    };
  }

  function getFolderIconId(folder) {
    if (folder.icon && FOLDER_ICON_BY_ID[folder.icon]) return folder.icon;
    if (folder.id === 'slide-decks') return 'bulb';
    if (folder.id === 'lesson-decks') return 'book';
    if (folder.id === 'test-decks') return 'target';
    if (folder.id === 'course-books') return 'doc';
    if (folder.id === 'whiteboards') return 'board';
    if (folder.id === 'notes') return 'pen';
    return 'folder';
  }

  function getFolderIconSvg(folder) {
    return FOLDER_ICON_BY_ID[getFolderIconId(folder)] || FOLDER_ICON_BY_ID.folder;
  }

  function getFolderTotalItemsCount(folder) {
    const direct = folder.items?.length || 0;
    const subTotal = (folder.subfolders || []).reduce((acc, sf) => acc + (sf.items?.length || 0), 0);
    return direct + subTotal;
  }

  function getFolderDecks(folder) {
    const all = [...(folder.items || [])];
    if (Array.isArray(folder.subfolders)) {
      folder.subfolders.forEach((sf) => {
        if (Array.isArray(sf.items)) all.push(...sf.items);
      });
    }
    return all;
  }

  function getAllSlideDecks() {
    const res = [];
    FOLDERS.filter((f) => !f.isToolFolder).forEach((f) => {
      res.push(...getFolderDecks(f));
    });
    return res;
  }

  function getDocsFolder() {
    return FOLDERS.find((f) => f.id === 'course-books') || { items: [] };
  }

  function getBoardsFolder() {
    return FOLDERS.find((f) => f.id === 'whiteboards') || { items: [] };
  }

  function getNotesFolder() {
    return FOLDERS.find((f) => f.id === 'notes') || { items: [] };
  }

  function getAllUnifiedItems() {
    return [...getAllSlideDecks(), ...getNotesFolder().items, ...getDocsFolder().items, ...getBoardsFolder().items];
  }

  const widgetsCtrl = createDashboardWidgets({
    getFolders: () =>
      FOLDERS.map((f) => {
        const disp = resolveToolFolderDisplay(f);
        const shortMap = {
          'slide-decks': 'Tips',
          'lesson-decks': 'Lesson',
          'test-decks': 'Test',
          'course-books': 'Docs',
          whiteboards: 'Board',
          notes: 'Notes'
        };
        return {
          id: f.id,
          title: disp.title,
          short: shortMap[f.id] || disp.title.slice(0, 6),
          count: getFolderTotalItemsCount(f)
        };
      }),
    getCounts: () => ({
      decks: getAllSlideDecks().length,
      docs: getDocsFolder().items.length,
      boards: getBoardsFolder().items.length,
      notes: getNotesFolder().items.length,
      total: getAllUnifiedItems().length
    }),
    onJumpFolder: (folderId) => jumpToFolder(folderId),
    onOpenClasses: () => onOpenClasses?.(''),
    getLang
  });

  function getFolderTone(folder) {
    if (folder.id === 'slide-decks') return 'tips';
    if (folder.id === 'lesson-decks') return 'lesson';
    if (folder.id === 'test-decks') return 'test';
    if (folder.id === 'course-books') return 'docs';
    if (folder.id === 'whiteboards') return 'board';
    if (folder.id === 'notes') return 'note';
    return 'custom';
  }

  function renderCard(item) {
    const toneIdx = getStableToneIndex(item.id);
    const pillText = item.pill || item.badge.split('·')[0].trim();
    const catText = item.cat || item.badge.split('·').slice(1).join('·').trim() || '';

    return `
      <a class="lib-card dash-ed-card is-${item.kind} is-tone-${toneIdx}" href="${item.href}" data-item-kind="${item.kind}" data-item-id="${escapeHtml(item.id)}" title="${escapeHtml(item.title)}">
        <div class="dash-ed-top">
          <div class="dash-ed-badges">
            <span class="dash-ed-pill">${escapeHtml(pillText)}</span>
            ${catText ? `<span class="dash-ed-cat">${escapeHtml(catText)}</span>` : ''}
          </div>
          <span class="dash-ed-actions">
            ${
              item.isCustomPdf
                ? `<button type="button" class="lib-card-del" data-delete-ebook="${escapeHtml(item.id)}" data-delete-title="${escapeHtml(item.title)}" title="${escapeHtml(t('delDocTitle'))}">×</button>`
                : item.isBoard
                  ? `<button type="button" class="lib-card-edit" data-rename-kind="board" data-rename-slug="${escapeHtml(item.id)}" data-rename-title="${escapeHtml(item.title)}" data-rename-sub="${escapeHtml(item.sub || '')}" title="${escapeHtml(t('renameBoardTitle'))}">✎</button><button type="button" class="lib-card-del" data-delete-board="${escapeHtml(item.id)}" data-delete-title="${escapeHtml(item.title)}" title="${escapeHtml(t('delBoardTitle'))}">×</button>`
                  : item.isNote
                    ? `<button type="button" class="lib-card-edit" data-rename-kind="note" data-rename-slug="${escapeHtml(item.id)}" data-rename-title="${escapeHtml(item.title)}" data-rename-sub="${escapeHtml(item.sub || '')}" title="${escapeHtml(t('renameNoteTitle'))}">✎</button><button type="button" class="lib-card-del" data-delete-note="${escapeHtml(item.id)}" data-delete-title="${escapeHtml(item.title)}" title="${escapeHtml(t('delNoteTitle'))}">×</button>`
                    : item.kind === 'slide' && item.relDir
                      ? `<button type="button" class="lib-card-edit" data-rename-kind="deck" data-rename-reldir="${escapeHtml(item.relDir)}" data-rename-title="${escapeHtml(item.title)}" title="${escapeHtml(t('renameDeckTitle'))}">✎</button><button type="button" class="lib-card-del" data-delete-deck="${escapeHtml(item.relDir)}" data-delete-title="${escapeHtml(item.title)}" title="${escapeHtml(t('delDeckTitle'))}">×</button>`
                      : ''
            }
          </span>
        </div>
        <h3 class="dash-ed-title">${escapeHtml(item.title)}</h3>
        ${item.sub ? `<p class="dash-ed-desc">${escapeHtml(item.sub)}</p>` : ''}
        <div class="dash-ed-foot">
          <span class="dash-ed-meta">${escapeHtml(item.meta)}</span>
          <span class="dash-ed-dot" style="background: ${item.dotB};" aria-hidden="true"></span>
        </div>
      </a>
    `;
  }

  function renderPinnedFolderTile(folder) {
    const disp = resolveToolFolderDisplay(folder);
    const isActive = openFolder === folder.id;
    const countVal = folder.subfolders?.length > 0 ? folder.subfolders.length : folder.items.length;
    const countLabel = `${String(countVal).padStart(2, '0')} ${disp.unit}`;
    const extraClasses = [
      'is-pinned-shortcut',
      isActive ? 'is-open' : '',
      folder.isToolFolder ? 'is-tool-folder' : '',
      folder.pinnedSlot === 'docs' ? 'is-pinned-docs' : '',
      folder.pinnedSlot === 'whiteboard' ? 'is-pinned-whiteboard' : ''
    ]
      .filter(Boolean)
      .join(' ');

    return `
      <div class="dash-pinned-item">
        <button
          type="button"
          class="lib-folder-tile ${extraClasses}"
          data-pinned-jump="${escapeHtml(folder.id)}"
          title="${escapeHtml(t('openFolderTitle', { name: disp.title }))}"
        >
          <div class="dash-folder-scale-box" aria-hidden="true">
            <div class="lib-folder-3d">
              <div class="folder-work-5"></div>
              <div class="folder-work-4"></div>
              <div class="folder-work-3"></div>
              <div class="folder-work-2"></div>
              <div class="folder-work-1">
                <span class="folder-front-num">${escapeHtml(folder.num)}</span>
              </div>
            </div>
          </div>
          <div class="lib-folder-meta">
            <span class="lib-folder-name">${escapeHtml(disp.title)}</span>
            <span class="lib-folder-sub">${escapeHtml(countLabel)}</span>
          </div>
        </button>
        <button type="button" class="dash-pinned-unpin" data-pin-folder="${escapeHtml(folder.id)}" title="${escapeHtml(t('dashUnpinTitle'))}">×</button>
      </div>
    `;
  }

  function renderPaginatedCards(items, currentPage, pageAttr, titleLabel, emptyText = t('emptyFolder')) {
    const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
    const safePage = Math.max(1, Math.min(totalPages, currentPage));
    const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
    const pageItems = items.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    return {
      safePage,
      totalPages,
      html: `
        ${
          pageItems.length > 0
            ? `<div class="library-grid-4x2">${pageItems.map(renderCard).join('')}</div>`
            : `<div class="lib-empty">${escapeHtml(emptyText)}</div>`
        }

        ${
          totalPages > 1
            ? `<nav class="lib-pagination" aria-label="${escapeHtml(titleLabel)}">
                <span class="lib-page-info">${t('dashPageInfo8', { p: safePage, t: totalPages })}</span>
                <div class="lib-page-btns">
                  <button type="button" class="ctrl-btn" ${pageAttr}="${safePage - 1}" ${safePage <= 1 ? 'disabled style="opacity:0.4;cursor:default;"' : ''}>${escapeHtml(t('prev'))}</button>
                  ${Array.from({ length: totalPages }, (_, i) => i + 1)
                    .map(
                      (p) => `
                    <button type="button" class="ctrl-btn ${p === safePage ? 'is-active' : ''}" ${pageAttr}="${p}">${p}</button>`
                    )
                    .join('')}
                  <button type="button" class="ctrl-btn" ${pageAttr}="${safePage + 1}" ${safePage >= totalPages ? 'disabled style="opacity:0.4;cursor:default;"' : ''}>${escapeHtml(t('next'))}</button>
                </div>
              </nav>`
            : ''
        }
      `
    };
  }

  function renderUnifiedLibrary() {
    const q = searchQuery.trim().toLowerCase();
    const activeFolderObj = FOLDERS.find((f) => f.id === openFolder) || null;
    const pinnedFolders = pinnedIds.map((id) => FOLDERS.find((f) => f.id === id)).filter(Boolean);

    // Contextual folder management actions (Creation actions live in the Left Sidebar to preserve Notebook Tab space)
    let actionsHtml = '';
    if (!q && activeFolderObj) {
      const disp = resolveToolFolderDisplay(activeFolderObj);
      const activeSub =
        activeFolderObj.subfolders?.length > 0 && openSubfolder
          ? activeFolderObj.subfolders.find((sf) => sf.id === openSubfolder) || null
          : null;
      if (activeFolderObj.id === 'course-books' || activeFolderObj.id === 'whiteboards' || activeFolderObj.id === 'notes') {
        actionsHtml = `
          <button type="button" class="ctrl-btn" data-rename-kind="folder" data-rename-folder="${escapeHtml(activeFolderObj.id)}" data-rename-title="${escapeHtml(disp.title)}" data-rename-sub="${escapeHtml(disp.sub)}" data-rename-icon="${escapeHtml(getFolderIconId(activeFolderObj))}">${escapeHtml(t('rename'))}</button>
        `;
      } else if (activeSub) {
        actionsHtml = `
          <button type="button" class="ctrl-btn" data-rename-kind="subfolder" data-rename-parent="${escapeHtml(activeFolderObj.id)}" data-rename-subfolder="${escapeHtml(activeSub.id)}" data-rename-title="${escapeHtml(activeSub.title)}" data-rename-sub="${escapeHtml(activeSub.sub || '')}" data-rename-code="${escapeHtml(activeSub.code || '')}">${escapeHtml(t('rename'))}</button>
          <button type="button" class="ctrl-btn ctrl-btn-danger" data-delete-folder="${escapeHtml(activeSub.id)}" data-delete-parent="${escapeHtml(activeFolderObj.id)}" data-delete-title="${escapeHtml(activeSub.title)}">${escapeHtml(t('deleteFolder'))}</button>
        `;
      } else {
        actionsHtml = `
          <button type="button" class="ctrl-btn" data-rename-kind="folder" data-rename-folder="${escapeHtml(activeFolderObj.id)}" data-rename-title="${escapeHtml(disp.title)}" data-rename-sub="${escapeHtml(disp.sub)}" data-rename-icon="${escapeHtml(getFolderIconId(activeFolderObj))}">${escapeHtml(t('rename'))}</button>
          ${
            activeFolderObj.isCustom
              ? `<button type="button" class="ctrl-btn ctrl-btn-danger" data-delete-folder="${escapeHtml(activeFolderObj.id)}" data-delete-parent="" data-delete-title="${escapeHtml(disp.title)}">${escapeHtml(t('deleteFolder'))}</button>`
              : ''
          }
        `;
      }
    }

    // Compute unified 4x2 items list
    let items = [];
    let currentPage = 1;
    let pageAttr = 'data-all-page';
    let label = t('dashFilterAll');
    let emptyText = t('emptyFolder');

    if (q) {
      items = getAllUnifiedItems().filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.badge.toLowerCase().includes(q) ||
          it.id.toLowerCase().includes(q)
      );
      currentPage = searchPage;
      pageAttr = 'data-search-page';
      label = q;
      emptyText = t('dashSearchEmpty', { q: searchQuery.trim() });
    } else if (!activeFolderObj) {
      items = getAllUnifiedItems();
      currentPage = allTabPage;
      pageAttr = 'data-all-page';
    } else if (activeFolderObj.subfolders?.length > 0 && openSubfolder) {
      const subObj = activeFolderObj.subfolders.find((sf) => sf.id === openSubfolder);
      items = subObj ? subObj.items : getFolderDecks(activeFolderObj);
      currentPage = subfolderPages[openSubfolder] || 1;
      pageAttr = 'data-subfolder-page';
      label = subObj ? subObj.title : activeFolderObj.title;
    } else if (activeFolderObj.subfolders?.length > 0) {
      items = getFolderDecks(activeFolderObj);
      currentPage = folderPages[activeFolderObj.id] || 1;
      pageAttr = 'data-folder-page';
      label = activeFolderObj.title;
    } else {
      items = activeFolderObj.items || [];
      currentPage = folderPages[activeFolderObj.id] || 1;
      pageAttr = 'data-folder-page';
      label = activeFolderObj.title;
      if (activeFolderObj.id === 'whiteboards') emptyText = t('emptyBoards');
      else if (activeFolderObj.id === 'notes') emptyText = t('emptyNotes');
    }

    const gridOut = renderPaginatedCards(items, currentPage, pageAttr, label, emptyText);

    // Subfolder pill strip when inside 2-level folder
    const subPillsHtml =
      !q && activeFolderObj && activeFolderObj.subfolders?.length > 0
        ? `<div class="dash-sub-pills-band">
            <button type="button" class="dash-sub-pill ${!openSubfolder ? 'is-active' : ''}" data-sub-pill="">
              <span>${escapeHtml(t('dashSubAll'))}</span>
              <span class="dash-sub-pill-cnt">${getFolderDecks(activeFolderObj).length}</span>
            </button>
            ${activeFolderObj.subfolders
              .map(
                (sf) => `
              <button type="button" class="dash-sub-pill ${openSubfolder === sf.id ? 'is-active' : ''}" data-sub-pill="${escapeHtml(sf.id)}">
                <span>${escapeHtml(sf.title)}</span>
                <span class="dash-sub-pill-cnt">${sf.items.length}</span>
              </button>`
              )
              .join('')}
          </div>`
        : '';

    return `
      <section class="dash-nb-wrap" aria-label="${escapeHtml(t('dashBreadcrumbRoot'))}">
        <div class="dash-nb-tabs-bar">
          <div class="dash-nb-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="dash-nb-tab ${!openFolder && !q ? 'is-active' : ''}"
              data-nb-tab=""
              aria-selected="${!openFolder && !q}"
              title="${escapeHtml(t('dashFilterAll'))}"
              style="--tab-z: ${FOLDERS.length + 5};"
            >
              <span class="dash-nb-tab-ico">${FOLDER_ICON_BY_ID.layers}</span>
              <span class="dash-nb-tab-text">${escapeHtml(t('dashFilterAll'))}</span>
            </button>
            ${FOLDERS.map((folder, idx) => {
              const disp = resolveToolFolderDisplay(folder);
              const isSel = openFolder === folder.id && !q;
              return `
                <button
                  type="button"
                  role="tab"
                  class="dash-nb-tab ${isSel ? 'is-active' : ''}"
                  data-nb-tab="${escapeHtml(folder.id)}"
                  aria-selected="${isSel}"
                  title="${escapeHtml(disp.title)}"
                  style="--tab-z: ${FOLDERS.length + 4 - idx};"
                >
                  <span class="dash-nb-tab-ico is-tone-${getFolderTone(folder)}">${getFolderIconSvg(folder)}</span>
                  <span class="dash-nb-tab-text">${escapeHtml(disp.title)}</span>
                </button>
              `;
            }).join('')}
          </div>
          ${actionsHtml.trim() ? `<div class="dash-nb-actions">${actionsHtml}</div>` : ''}
        </div>

        <div class="dash-nb-sheet">
          ${
            !q
              ? `<div class="dash-pinned-band">
                  ${
                    pinnedFolders.length > 0
                      ? `<div class="dash-pinned-grid">${pinnedFolders.map(renderPinnedFolderTile).join('')}</div>`
                      : ''
                  }
                </div>`
              : ''
          }
          ${subPillsHtml}
          ${gridOut.html}
        </div>
      </section>
    `;
  }

  function renderSectionDShortcuts() {
    return `
      <footer class="dash-sec dash-sec-d lib-shortcuts-ref" aria-label="${escapeHtml(t('shortcutsHead'))}">
        <div class="lib-shortcuts-head">
          <span>${escapeHtml(t('shortcutsHead'))}</span>
          <a class="ctrl-btn" href="/brandsheet.html" target="_blank" rel="noopener">${escapeHtml(t('customiseStyle'))}</a>
        </div>
        <div class="lib-shortcuts-grid">
          <div class="lib-sc-col">
            <div class="lib-sc-group">${escapeHtml(t('scGroupNav'))}</div>
            <div class="lib-sc-row"><kbd>← / →</kbd><span>${escapeHtml(t('scNavArrows'))}</span></div>
            <div class="lib-sc-row"><kbd>Home / End</kbd><span>${escapeHtml(t('scNavHomeEnd'))}</span></div>
            <div class="lib-sc-row"><kbd>+ / − / 0</kbd><span>${escapeHtml(t('scNavZoom'))}</span></div>
            <div class="lib-sc-row"><kbd>G</kbd><span>${escapeHtml(t('scNavGrid'))}</span></div>
            <div class="lib-sc-row"><kbd>E</kbd><span>${escapeHtml(t('scNavEditor'))}</span></div>
            <div class="lib-sc-row"><kbd>F</kbd><span>${escapeHtml(t('scNavFs'))}</span></div>
          </div>

          <div class="lib-sc-col">
            <div class="lib-sc-group">${escapeHtml(t('scGroupTools'))}</div>
            <div class="lib-sc-row"><kbd>V</kbd><span>${escapeHtml(t('scToolHand'))}</span></div>
            <div class="lib-sc-row"><kbd>L</kbd><span>${escapeHtml(t('scToolLaser'))}</span></div>
            <div class="lib-sc-row"><kbd>P</kbd><span>${escapeHtml(t('scToolPen'))}</span></div>
            <div class="lib-sc-row"><kbd>R</kbd><span>${escapeHtml(t('scToolRect'))}</span></div>
            <div class="lib-sc-row"><kbd>T</kbd><span>${escapeHtml(t('scToolText'))}</span></div>
            <div class="lib-sc-row"><kbd>H</kbd><span>${escapeHtml(t('scToolHl'))}</span></div>
            <div class="lib-sc-row"><kbd>S</kbd><span>${escapeHtml(t('scToolSpot'))}</span></div>
          </div>

          <div class="lib-sc-col">
            <div class="lib-sc-group">${escapeHtml(t('scGroupWidgets'))}</div>
            <div class="lib-sc-row"><kbd>N</kbd><span>${escapeHtml(t('scWidNote'))}</span></div>
            <div class="lib-sc-row"><kbd>K</kbd><span>${escapeHtml(t('scWidStem'))}</span></div>
            <div class="lib-sc-row"><kbd>M</kbd><span>${escapeHtml(t('scWidTimer'))}</span></div>
            <div class="lib-sc-row"><kbd>Ctrl + Scroll</kbd><span>${escapeHtml(t('scWidWheel'))}</span></div>
            <div class="lib-sc-row"><kbd>Ctrl + Z</kbd><span>${escapeHtml(t('scWidUndo'))}</span></div>
            <div class="lib-sc-row"><kbd>C</kbd><span>${escapeHtml(t('scWidClear'))}</span></div>
            <div class="lib-sc-row"><kbd>Esc</kbd><span>${escapeHtml(t('scWidEsc'))}</span></div>
          </div>
        </div>
      </footer>
    `;
  }

  function renderBreadcrumb() {
    const bcEl = rootEl.querySelector('#dash-breadcrumb');
    if (!bcEl) return;

    const q = searchQuery.trim();
    const activeFolderObj = FOLDERS.find((f) => f.id === openFolder) || null;
    const activeSub =
      activeFolderObj && openSubfolder
        ? activeFolderObj.subfolders?.find((sf) => sf.id === openSubfolder) || null
        : null;

    if (q) {
      bcEl.innerHTML = `
        <button type="button" class="dash-bc-link" data-bc-home>${escapeHtml(t('dashBreadcrumbRoot'))}</button>
        <span class="dash-bc-sep">›</span>
        <span class="dash-bc-cur">${escapeHtml(q)}</span>
      `;
    } else if (!activeFolderObj) {
      bcEl.innerHTML = `
        <span class="dash-bc-link">${escapeHtml(t('dashBreadcrumbRoot'))}</span>
        <span class="dash-bc-sep">›</span>
        <span class="dash-bc-cur">${escapeHtml(t('dashFilterAll'))}</span>
      `;
    } else {
      const disp = resolveToolFolderDisplay(activeFolderObj);
      bcEl.innerHTML = `
        <button type="button" class="dash-bc-link" data-bc-home>${escapeHtml(t('dashBreadcrumbRoot'))}</button>
        <span class="dash-bc-sep">›</span>
        ${
          activeSub
            ? `<button type="button" class="dash-bc-link" data-bc-folder="${escapeHtml(activeFolderObj.id)}">${escapeHtml(disp.title)}</button>
               <span class="dash-bc-sep">›</span>
               <span class="dash-bc-cur">${escapeHtml(activeSub.code)} · ${escapeHtml(activeSub.title)}</span>`
            : `<span class="dash-bc-cur">${escapeHtml(disp.title)}</span>`
        }
      `;
    }

    bcEl.querySelector('[data-bc-home]')?.addEventListener('click', () => {
      openFolder = null;
      openSubfolder = null;
      searchQuery = '';
      const inp = rootEl.querySelector('#dash-search-input');
      if (inp) inp.value = '';
      syncSidebarTreeClasses();
      renderWorkspace();
    });

    bcEl.querySelector('[data-bc-folder]')?.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.bcFolder;
      openFolder = id;
      openSubfolder = null;
      expandedTreeId = id;
      syncSidebarTreeClasses();
      renderWorkspace();
    });
  }

  function syncSidebarTreeClasses() {
    const homeBtn = rootEl.querySelector('[data-nav-home]');
    if (homeBtn) {
      homeBtn.classList.toggle('is-active', !openFolder && !searchQuery.trim());
    }
    const pinnedSet = new Set(pinnedIds);
    rootEl.querySelectorAll('.dash-tree-group').forEach((grp) => {
      const id = grp.dataset.treeGroup;
      const isExpanded = expandedTreeId === id;
      grp.classList.toggle('is-expanded', isExpanded);
      const toggleBtn = grp.querySelector('[data-tree-toggle]');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(isExpanded));

      const row = grp.querySelector('.dash-tree-row');
      if (row) {
        row.classList.toggle('is-active', openFolder === id && !openSubfolder && !searchQuery.trim());
      }
      const pinBtn = grp.querySelector('[data-pin-folder]');
      if (pinBtn) {
        const isPin = pinnedSet.has(id);
        pinBtn.classList.toggle('is-pinned', isPin);
        pinBtn.title = isPin ? t('dashUnpinTitle') : t('dashPinTitle');
      }
      grp.querySelectorAll('[data-tree-sub]').forEach((subBtn) => {
        subBtn.classList.toggle(
          'is-active',
          openFolder === id && openSubfolder === subBtn.dataset.treeSub && !searchQuery.trim()
        );
      });
    });
  }

  function syncSidebarCounts() {
    FOLDERS.forEach((f) => {
      const countEl = rootEl.querySelector(`[data-tree-count="${f.id}"]`);
      if (countEl) countEl.textContent = String(getFolderTotalItemsCount(f));
    });
    const totalAll = getAllUnifiedItems().length;
    const subEl = rootEl.querySelector('.dash-brand-sub');
    if (subEl) subEl.textContent = t('dashWorkspaceSub', { n: totalAll });
  }

  function renderWorkspace() {
    const wsEl = rootEl.querySelector('#dash-workspace');
    if (!wsEl) return;
    renderBreadcrumb();
    wsEl.innerHTML = widgetsCtrl.renderSection() + renderUnifiedLibrary() + renderSectionDShortcuts();
    bindWorkspaceEvents();
  }

  function renderIconPickerMarkup(selectedIcon = 'folder') {
    return `
      <div class="cf-field" id="cf-icon-row">
        <span>${escapeHtml(t('dashFieldIcon'))}</span>
        <input type="hidden" name="icon" id="cf-icon-val" value="${escapeHtml(selectedIcon || 'folder')}">
        <div class="cf-icon-grid">
          ${FOLDER_ICONS.map(
            (ic) => `
            <button type="button" class="cf-icon-opt ${selectedIcon === ic.id ? 'is-active' : ''}" data-pick-icon="${ic.id}" title="${ic.label}">
              ${ic.svg}
            </button>`
          ).join('')}
        </div>
      </div>
    `;
  }

  function renderCreateFolderModal() {
    if (!createModalOpen) return '';
    const parentChoices = FOLDERS.filter((f) => !f.isToolFolder);
    const defaultParent = openFolder && !FOLDERS.find((f) => f.id === openFolder)?.isToolFolder ? openFolder : '';
    return `
      <div class="cf-modal-backdrop" data-action="close-create-modal">
        <div class="cf-modal" role="dialog" aria-modal="true" aria-labelledby="cf-modal-title">
          <div class="cf-modal-head">
            <h3 id="cf-modal-title">${escapeHtml(t('modalCreateFolder'))}</h3>
            <button type="button" class="cf-close-btn" data-action="close-create-modal" aria-label="${escapeHtml(t('close'))}">×</button>
          </div>
          <form id="cf-create-form" class="cf-form">
            <label class="cf-field">
              <span>${escapeHtml(t('fieldLocation'))}</span>
              <select name="parentFolder" id="cf-parent-select">
                <option value="" ${defaultParent === '' ? 'selected' : ''}>${escapeHtml(t('locRoot'))}</option>
                ${parentChoices
                  .map(
                    (f) =>
                      `<option value="${escapeHtml(f.id)}" ${defaultParent === f.id ? 'selected' : ''}>${escapeHtml(t('locInside', { num: f.num, title: f.title }))}</option>`
                  )
                  .join('')}
              </select>
            </label>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldFolderName'))}</span>
              <input type="text" name="title" id="cf-title-input" placeholder="${escapeHtml(t('phFolderName'))}" required maxlength="60" autocomplete="off">
            </label>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldSub'))}</span>
              <input type="text" name="sub" id="cf-sub-input" placeholder="${escapeHtml(t('phFolderSub'))}" maxlength="80" autocomplete="off">
            </label>
            ${defaultParent ? '' : renderIconPickerMarkup('folder')}
            <label class="cf-field cf-code-row ${defaultParent ? '' : 'is-hidden'}" id="cf-code-row">
              <span>${escapeHtml(t('fieldCode'))}</span>
              <input type="text" name="code" id="cf-code-input" placeholder="${escapeHtml(t('phCode'))}" maxlength="8" autocomplete="off">
            </label>
            ${createError ? `<div class="cf-error">${escapeHtml(createError)}</div>` : ''}
            <div class="cf-actions">
              <button type="button" class="ctrl-btn" data-action="close-create-modal">${escapeHtml(t('cancel'))}</button>
              <button type="submit" class="ctrl-btn is-active" ${createBusy ? 'disabled' : ''}>
                ${escapeHtml(createBusy ? t('creating') : t('btnCreateFolder'))}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderRenameModal() {
    if (!renameTarget) return '';
    const isSub = renameTarget.kind === 'subfolder';
    const isDeck = renameTarget.kind === 'deck';
    const isBoard = renameTarget.kind === 'board';
    const isNote = renameTarget.kind === 'note';
    const isRootFolder = renameTarget.kind === 'folder';
    const heading = isNote
      ? t('modalRenameNote')
      : isBoard
        ? t('modalRenameBoard')
        : isDeck
          ? t('modalRenameDeck')
          : isSub
            ? t('modalRenameSub')
            : t('modalRenameFolder');
    return `
      <div class="cf-modal-backdrop" data-action="close-rename-modal">
        <div class="cf-modal" role="dialog" aria-modal="true" aria-labelledby="cf-rename-title">
          <div class="cf-modal-head">
            <h3 id="cf-rename-title">${escapeHtml(heading)}</h3>
            <button type="button" class="cf-close-btn" data-action="close-rename-modal" aria-label="${escapeHtml(t('close'))}">×</button>
          </div>
          <form id="cf-rename-form" class="cf-form">
            <label class="cf-field">
              <span>${escapeHtml(t('fieldNewTitle'))}</span>
              <input type="text" name="title" id="cf-rename-input" value="${escapeHtml(renameTarget.title || '')}" required maxlength="100" autocomplete="off">
            </label>
            ${
              !isDeck
                ? `<label class="cf-field">
                    <span>${escapeHtml(t('fieldSub'))}</span>
                    <input type="text" name="sub" value="${escapeHtml(renameTarget.sub || '')}" maxlength="80" autocomplete="off">
                  </label>`
                : ''
            }
            ${isRootFolder ? renderIconPickerMarkup(renameTarget.icon || 'folder') : ''}
            ${
              isSub
                ? `<label class="cf-field">
                    <span>${escapeHtml(t('fieldCodeShort'))}</span>
                    <input type="text" name="code" value="${escapeHtml(renameTarget.code || '')}" maxlength="8" autocomplete="off">
                  </label>`
                : ''
            }
            ${renameError ? `<div class="cf-error">${escapeHtml(renameError)}</div>` : ''}
            <div class="cf-actions">
              <button type="button" class="ctrl-btn" data-action="close-rename-modal">${escapeHtml(t('cancel'))}</button>
              <button type="submit" class="ctrl-btn is-active" ${renameBusy ? 'disabled' : ''}>
                ${escapeHtml(renameBusy ? t('saving') : t('save'))}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderCreateDeckModal() {
    if (!createDeckTarget) return '';
    const deckFolders = FOLDERS.filter((f) => !f.isToolFolder);
    const folderObj = deckFolders.find((f) => f.id === createDeckTarget.folderId) || deckFolders[0];
    if (!folderObj) return '';
    const hasSubs = Array.isArray(folderObj.subfolders) && folderObj.subfolders.length > 0;
    return `
      <div class="cf-modal-backdrop" data-action="close-create-deck-modal">
        <div class="cf-modal" role="dialog" aria-modal="true" aria-labelledby="cf-deck-modal-title">
          <div class="cf-modal-head">
            <h3 id="cf-deck-modal-title">${escapeHtml(t('modalCreateDeck'))}</h3>
            <button type="button" class="cf-close-btn" data-action="close-create-deck-modal" aria-label="${escapeHtml(t('close'))}">×</button>
          </div>
          <form id="cf-create-deck-form" class="cf-form">
            <label class="cf-field">
              <span>${escapeHtml(t('fieldFolder'))}</span>
              <select name="folderId" id="cf-deck-folder-select">
                ${deckFolders
                  .map(
                    (f) =>
                      `<option value="${escapeHtml(f.id)}" ${f.id === folderObj.id ? 'selected' : ''}>${escapeHtml(f.num)} · ${escapeHtml(f.title)}</option>`
                  )
                  .join('')}
              </select>
            </label>
            <div id="cf-deck-sub-wrap">
              ${
                hasSubs
                  ? `<label class="cf-field">
                      <span>${escapeHtml(t('fieldSubfolder'))}</span>
                      <select name="subfolderId">
                        ${folderObj.subfolders
                          .map(
                            (sf) =>
                              `<option value="${escapeHtml(sf.id)}" ${sf.id === createDeckTarget.subfolderId ? 'selected' : ''}>${escapeHtml(sf.code)} · ${escapeHtml(sf.title)}</option>`
                          )
                          .join('')}
                      </select>
                    </label>`
                  : ''
              }
            </div>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldDeckTitle'))}</span>
              <input type="text" name="title" id="cf-deck-title-input" placeholder="${escapeHtml(t('phDeckTitle'))}" required maxlength="100" autocomplete="off">
            </label>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldDeckSub'))}</span>
              <input type="text" name="subtitle" placeholder="${escapeHtml(t('phDeckSub'))}" maxlength="160" autocomplete="off">
            </label>
            ${createDeckError ? `<div class="cf-error">${escapeHtml(createDeckError)}</div>` : ''}
            <div class="cf-actions">
              <button type="button" class="ctrl-btn" data-action="close-create-deck-modal">${escapeHtml(t('cancel'))}</button>
              <button type="submit" class="ctrl-btn is-active" ${createDeckBusy ? 'disabled' : ''}>
                ${escapeHtml(createDeckBusy ? t('creating') : t('btnCreateDeck'))}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderCreateNoteModal() {
    if (!createNoteOpen) return '';
    return `
      <div class="cf-modal-backdrop" data-action="close-create-note-modal">
        <div class="cf-modal" role="dialog" aria-modal="true" aria-labelledby="cf-note-modal-title">
          <div class="cf-modal-head">
            <h3 id="cf-note-modal-title">${escapeHtml(t('modalCreateNote'))}</h3>
            <button type="button" class="cf-close-btn" data-action="close-create-note-modal" aria-label="${escapeHtml(t('close'))}">×</button>
          </div>
          <form id="cf-create-note-form" class="cf-form">
            <label class="cf-field">
              <span>${escapeHtml(t('fieldNoteTitle'))}</span>
              <input type="text" name="title" id="cf-note-title-input" placeholder="${escapeHtml(t('phNoteTitle'))}" required maxlength="100" autocomplete="off">
            </label>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldNoteSub'))}</span>
              <input type="text" name="subtitle" placeholder="${escapeHtml(t('phNoteSub'))}" maxlength="120" autocomplete="off">
            </label>
            ${createNoteError ? `<div class="cf-error">${escapeHtml(createNoteError)}</div>` : ''}
            <div class="cf-actions">
              <button type="button" class="ctrl-btn" data-action="close-create-note-modal">${escapeHtml(t('cancel'))}</button>
              <button type="submit" class="ctrl-btn is-active" ${createNoteBusy ? 'disabled' : ''}>
                ${escapeHtml(createNoteBusy ? t('creating') : t('btnCreateNote'))}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderCreateBoardModal() {
    if (!createBoardOpen) return '';
    return `
      <div class="cf-modal-backdrop" data-action="close-create-board-modal">
        <div class="cf-modal" role="dialog" aria-modal="true" aria-labelledby="cf-board-modal-title">
          <div class="cf-modal-head">
            <h3 id="cf-board-modal-title">${escapeHtml(t('modalCreateBoard'))}</h3>
            <button type="button" class="cf-close-btn" data-action="close-create-board-modal" aria-label="${escapeHtml(t('close'))}">×</button>
          </div>
          <form id="cf-create-board-form" class="cf-form">
            <label class="cf-field">
              <span>${escapeHtml(t('fieldBoardTitle'))}</span>
              <input type="text" name="title" id="cf-board-title-input" placeholder="${escapeHtml(t('phBoardTitle'))}" required maxlength="100" autocomplete="off">
            </label>
            <label class="cf-field">
              <span>${escapeHtml(t('fieldBoardSub'))}</span>
              <input type="text" name="subtitle" placeholder="${escapeHtml(t('phBoardSub'))}" maxlength="100" autocomplete="off">
            </label>
            ${createBoardError ? `<div class="cf-error">${escapeHtml(createBoardError)}</div>` : ''}
            <div class="cf-actions">
              <button type="button" class="ctrl-btn" data-action="close-create-board-modal">${escapeHtml(t('cancel'))}</button>
              <button type="submit" class="ctrl-btn is-active" ${createBoardBusy ? 'disabled' : ''}>
                ${escapeHtml(createBoardBusy ? t('creating') : t('btnCreateBoard'))}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderModalsOnly() {
    const slot = rootEl.querySelector('#dash-modals-slot');
    if (!slot) return;
    slot.innerHTML = `
      ${renderCreateFolderModal()}
      ${renderRenameModal()}
      ${renderCreateDeckModal()}
      ${renderCreateNoteModal()}
      ${renderCreateBoardModal()}
    `;
    bindModalEvents();
  }

  function jumpToFolder(id) {
    const folderObj = FOLDERS.find((f) => f.id === id);
    const hasSubs = Boolean(folderObj?.subfolders?.length);
    openFolder = id || null;
    openSubfolder = null;
    expandedTreeId = hasSubs ? id : null;
    searchQuery = '';
    const inp = rootEl.querySelector('#dash-search-input');
    if (inp && inp.value) inp.value = '';
    syncSidebarTreeClasses();
    renderWorkspace();
  }

  function bindWorkspaceEvents() {
    const wsEl = rootEl.querySelector('#dash-workspace');
    if (!wsEl) return;

    widgetsCtrl.bind(wsEl);

    wsEl.querySelectorAll('[data-widget-jump]').forEach((btn) => {
      btn.addEventListener('click', () => jumpToFolder(btn.dataset.widgetJump));
    });

    wsEl.querySelectorAll('[data-nb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.nbTab || '';
        jumpToFolder(id || null);
      });
    });

    wsEl.querySelectorAll('[data-pinned-jump]').forEach((btn) => {
      btn.addEventListener('click', () => jumpToFolder(btn.dataset.pinnedJump));
    });

    wsEl.querySelectorAll('[data-pin-folder]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePinFolder(btn.dataset.pinFolder);
      });
    });

    wsEl.querySelectorAll('[data-sub-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subId = btn.dataset.subPill || '';
        openSubfolder = subId || null;
        expandedTreeId = openFolder;
        syncSidebarTreeClasses();
        renderWorkspace();
      });
    });

    wsEl.querySelectorAll('[data-all-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.dataset.allPage, 10);
        if (!Number.isNaN(p) && p >= 1) {
          allTabPage = p;
          renderWorkspace();
        }
      });
    });

    wsEl.querySelectorAll('[data-search-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.dataset.searchPage, 10);
        if (!Number.isNaN(p) && p >= 1) {
          searchPage = p;
          renderWorkspace();
        }
      });
    });

    wsEl.querySelectorAll('[data-folder-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!openFolder) return;
        const next = parseInt(btn.dataset.folderPage, 10);
        if (!Number.isNaN(next) && next >= 1) {
          folderPages[openFolder] = next;
          renderWorkspace();
        }
      });
    });

    wsEl.querySelectorAll('[data-subfolder-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!openSubfolder) return;
        const next = parseInt(btn.dataset.subfolderPage, 10);
        if (!Number.isNaN(next) && next >= 1) {
          subfolderPages[openSubfolder] = next;
          renderWorkspace();
        }
      });
    });

    wsEl.querySelectorAll('[data-item-id]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (link.dataset.itemKind === 'pdf') {
          onOpenBook(link.dataset.itemId, 1);
        } else if (link.dataset.itemKind === 'board') {
          onOpenBoard?.(link.dataset.itemId);
        } else if (link.dataset.itemKind === 'note') {
          onOpenNote?.(link.dataset.itemId, 1);
        } else {
          onOpenDeck(link.dataset.itemId, 1);
        }
      });
    });

    wsEl.querySelectorAll('[data-rename-kind]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        renameTarget = {
          kind: btn.dataset.renameKind,
          folderId: btn.dataset.renameFolder || '',
          parentFolder: btn.dataset.renameParent || '',
          subfolderId: btn.dataset.renameSubfolder || '',
          relDir: btn.dataset.renameReldir || '',
          slug: btn.dataset.renameSlug || '',
          title: btn.dataset.renameTitle || '',
          sub: btn.dataset.renameSub || '',
          code: btn.dataset.renameCode || '',
          icon: btn.dataset.renameIcon || 'folder'
        };
        renameError = '';
        renameBusy = false;
        renderModalsOnly();
        const inp = rootEl.querySelector('#cf-rename-input');
        if (inp) {
          inp.focus();
          inp.select();
        }
      });
    });

    wsEl.querySelectorAll('[data-delete-deck]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const relDir = btn.dataset.deleteDeck;
        const title = btn.dataset.deleteTitle || relDir;
        if (!window.confirm(t('confirmDeleteDeck', { title }))) return;
        try {
          const resp = await fetch('/@api/delete-deck', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ relDir })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || 'Error deleting Slide Deck.');
            return;
          }
          window.location.reload();
        } catch {
          window.alert(t('serverError'));
        }
      });
    });

    wsEl.querySelectorAll('[data-delete-board]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slug = btn.dataset.deleteBoard;
        const title = btn.dataset.deleteTitle || slug;
        if (!window.confirm(t('confirmDeleteBoard', { title }))) return;
        try {
          const resp = await fetch('/@api/boards/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || 'Error deleting Whiteboard.');
            return;
          }
          window.location.reload();
        } catch {
          window.alert(t('serverError'));
        }
      });
    });

    wsEl.querySelectorAll('[data-delete-note]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slug = btn.dataset.deleteNote;
        const title = btn.dataset.deleteTitle || slug;
        if (!window.confirm(t('confirmDeleteNote', { title }))) return;
        try {
          const resp = await fetch('/@api/notes/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || 'Error deleting Note.');
            return;
          }
          const freshNotes = await fetchAllNotes();
          if (!unmounted) {
            const notesFolder = FOLDERS.find((f) => f.id === 'notes');
            if (notesFolder) notesFolder.items = mapNoteItems(freshNotes);
            syncSidebarCounts();
            renderWorkspace();
          }
        } catch {
          window.alert(t('serverError'));
        }
      });
    });

    wsEl.querySelectorAll('[data-delete-ebook]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.dataset.deleteEbook;
        const title = btn.dataset.deleteTitle || id;
        if (!window.confirm(t('confirmDeleteDoc', { title }))) return;
        try {
          const resp = await fetch('/@api/documents/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || 'Error deleting document.');
            return;
          }
          const freshBooks = await fetchAllCourseBooks();
          if (!unmounted) {
            const docsFolder = FOLDERS.find((f) => f.id === 'course-books');
            if (docsFolder) {
              docsFolder.items = mapCourseBookItems(freshBooks);
            }
            syncSidebarCounts();
            renderWorkspace();
          }
        } catch {
          window.alert(t('serverError'));
        }
      });
    });

    wsEl.querySelectorAll('[data-delete-folder]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const folderId = btn.dataset.deleteFolder;
        const parentFolder = btn.dataset.deleteParent || '';
        const title = btn.dataset.deleteTitle || folderId;
        if (!window.confirm(t('confirmDeleteFolder', { title }))) return;
        try {
          const resp = await fetch('/@api/delete-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderId, parentFolder })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || 'Error deleting folder.');
            return;
          }
          window.location.reload();
        } catch {
          window.alert(t('serverError'));
        }
      });
    });

    wsEl.querySelector('[data-action="open-create-board"]')?.addEventListener('click', () => {
      createBoardOpen = true;
      createBoardError = '';
      createBoardBusy = false;
      renderModalsOnly();
      rootEl.querySelector('#cf-board-title-input')?.focus();
    });

    wsEl.querySelectorAll('[data-create-deck-folder]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const fId = btn.dataset.createDeckFolder || '';
        if (!fId || fId === 'course-books') return;
        createDeckTarget = {
          folderId: fId,
          subfolderId: btn.dataset.createDeckSub || ''
        };
        createDeckError = '';
        createDeckBusy = false;
        renderModalsOnly();
        rootEl.querySelector('#cf-deck-title-input')?.focus();
      });
    });
  }

  function bindModalEvents() {
    rootEl.querySelectorAll('[data-pick-icon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIcon = btn.dataset.pickIcon;
        const hiddenInp = rootEl.querySelector('#cf-icon-val');
        if (hiddenInp) hiddenInp.value = nextIcon;
        rootEl.querySelectorAll('[data-pick-icon]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
      });
    });

    rootEl.querySelectorAll('[data-action="close-rename-modal"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        renameTarget = null;
        renameError = '';
        renameBusy = false;
        renderModalsOnly();
      });
    });

    rootEl.querySelector('#cf-rename-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (renameBusy || !renameTarget) return;
      const fd = new FormData(e.currentTarget);
      const title = String(fd.get('title') || '').trim();
      const sub = String(fd.get('sub') || '').trim();
      const code = String(fd.get('code') || '').trim();
      const icon = fd.has('icon') ? String(fd.get('icon') || '').trim() : undefined;

      if (!title) {
        renameError = t('errEnterTitle');
        renderModalsOnly();
        return;
      }

      renameBusy = true;
      renameError = '';
      renderModalsOnly();

      try {
        const isBoardRename = renameTarget.kind === 'board';
        const isNoteRename = renameTarget.kind === 'note';
        const endpoint = isNoteRename
          ? '/@api/notes/rename'
          : isBoardRename
            ? '/@api/boards/rename'
            : '/@api/rename-item';
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            isBoardRename || isNoteRename
              ? { slug: renameTarget.slug, title, subtitle: sub }
              : {
                  kind: renameTarget.kind,
                  folderId: renameTarget.folderId,
                  parentFolder: renameTarget.parentFolder,
                  subfolderId: renameTarget.subfolderId,
                  relDir: renameTarget.relDir,
                  title,
                  sub,
                  code,
                  ...(icon !== undefined ? { icon } : {})
                }
          )
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          renameBusy = false;
          renameError = data.error || 'Cannot rename (localhost only).';
          renderModalsOnly();
          return;
        }
        renameTarget = null;
        renameBusy = false;
        window.location.reload();
      } catch {
        renameBusy = false;
        renameError = t('serverError');
        renderModalsOnly();
      }
    });

    rootEl.querySelectorAll('[data-action="close-create-note-modal"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        createNoteOpen = false;
        createNoteError = '';
        createNoteBusy = false;
        renderModalsOnly();
      });
    });

    rootEl.querySelector('#cf-create-note-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (createNoteBusy) return;
      const fd = new FormData(e.currentTarget);
      const title = String(fd.get('title') || '').trim();
      const subtitle = String(fd.get('subtitle') || '').trim();
      if (!title) {
        createNoteError = t('errEnterNote');
        renderModalsOnly();
        return;
      }
      createNoteBusy = true;
      createNoteError = '';
      renderModalsOnly();
      try {
        const resp = await fetch('/@api/notes/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, subtitle })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok || !data.slug) {
          createNoteBusy = false;
          createNoteError = data.error || 'Cannot create Note (localhost only).';
          renderModalsOnly();
          return;
        }
        createNoteOpen = false;
        createNoteBusy = false;
        window.location.href = `${window.location.pathname}?note=${encodeURIComponent(data.slug)}#1`;
      } catch {
        createNoteBusy = false;
        createNoteError = t('serverError');
        renderModalsOnly();
      }
    });

    rootEl.querySelectorAll('[data-action="close-create-board-modal"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        createBoardOpen = false;
        createBoardError = '';
        createBoardBusy = false;
        renderModalsOnly();
      });
    });

    rootEl.querySelector('#cf-create-board-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (createBoardBusy) return;
      const fd = new FormData(e.currentTarget);
      const title = String(fd.get('title') || '').trim();
      const subtitle = String(fd.get('subtitle') || '').trim();
      if (!title) {
        createBoardError = t('errEnterBoard');
        renderModalsOnly();
        return;
      }
      createBoardBusy = true;
      createBoardError = '';
      renderModalsOnly();
      try {
        const resp = await fetch('/@api/boards/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, subtitle })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok || !data.slug) {
          createBoardBusy = false;
          createBoardError = data.error || 'Cannot create board (localhost only).';
          renderModalsOnly();
          return;
        }
        createBoardOpen = false;
        createBoardBusy = false;
        window.location.href = `${window.location.pathname}?board=${encodeURIComponent(data.slug)}`;
      } catch {
        createBoardBusy = false;
        createBoardError = t('serverError');
        renderModalsOnly();
      }
    });

    rootEl.querySelectorAll('[data-action="close-create-modal"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        createModalOpen = false;
        createError = '';
        createBusy = false;
        renderModalsOnly();
      });
    });

    const parentSelect = rootEl.querySelector('#cf-parent-select');
    const codeRow = rootEl.querySelector('#cf-code-row');
    const iconRow = rootEl.querySelector('#cf-icon-row');
    parentSelect?.addEventListener('change', () => {
      const hasParent = Boolean(parentSelect.value);
      if (codeRow) codeRow.classList.toggle('is-hidden', !hasParent);
      if (iconRow) iconRow.classList.toggle('is-hidden', hasParent);
    });

    rootEl.querySelector('#cf-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (createBusy) return;
      const fd = new FormData(e.currentTarget);
      const title = String(fd.get('title') || '').trim();
      const sub = String(fd.get('sub') || '').trim();
      const parentFolder = String(fd.get('parentFolder') || '').trim();
      const code = String(fd.get('code') || '').trim();
      const icon = String(fd.get('icon') || '').trim();

      if (!title) {
        createError = t('errEnterFolder');
        renderModalsOnly();
        return;
      }

      createBusy = true;
      createError = '';
      renderModalsOnly();

      try {
        const resp = await fetch('/@api/create-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, sub, parentFolder, code, icon })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          createBusy = false;
          createError = data.error || 'Cannot create folder (localhost only).';
          renderModalsOnly();
          return;
        }
        createModalOpen = false;
        createBusy = false;
        window.location.reload();
      } catch {
        createBusy = false;
        createError = t('serverError');
        renderModalsOnly();
      }
    });

    rootEl.querySelectorAll('[data-action="close-create-deck-modal"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        createDeckTarget = null;
        createDeckError = '';
        createDeckBusy = false;
        renderModalsOnly();
      });
    });

    rootEl.querySelector('#cf-deck-folder-select')?.addEventListener('change', (e) => {
      const nextFolderId = e.currentTarget.value;
      const nextFolder = FOLDERS.find((f) => f.id === nextFolderId && !f.isToolFolder);
      const subWrap = rootEl.querySelector('#cf-deck-sub-wrap');
      if (!subWrap) return;
      if (nextFolder?.subfolders?.length > 0) {
        subWrap.innerHTML = `
          <label class="cf-field">
            <span>${escapeHtml(t('fieldSubfolder'))}</span>
            <select name="subfolderId">
              ${nextFolder.subfolders
                .map((sf) => `<option value="${escapeHtml(sf.id)}">${escapeHtml(sf.code)} · ${escapeHtml(sf.title)}</option>`)
                .join('')}
            </select>
          </label>
        `;
      } else {
        subWrap.innerHTML = '';
      }
    });

    rootEl.querySelector('#cf-create-deck-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (createDeckBusy || !createDeckTarget) return;
      const fd = new FormData(e.currentTarget);
      const folderId = String(fd.get('folderId') || createDeckTarget.folderId || 'slide-decks').trim();
      const title = String(fd.get('title') || '').trim();
      const subtitle = String(fd.get('subtitle') || '').trim();
      const subfolderId = String(fd.get('subfolderId') ?? createDeckTarget.subfolderId ?? '').trim();

      if (!title) {
        createDeckError = t('errEnterDeck');
        renderModalsOnly();
        return;
      }

      createDeckBusy = true;
      createDeckError = '';
      renderModalsOnly();

      try {
        const resp = await fetch('/@api/create-deck', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            folderId,
            subfolderId,
            title,
            subtitle
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok || !data.slug) {
          createDeckBusy = false;
          createDeckError = data.error || 'Cannot create Slide Deck (localhost only).';
          renderModalsOnly();
          return;
        }
        try {
          sessionStorage.setItem('openEditorOnLoad', data.slug);
        } catch {}
        createDeckTarget = null;
        createDeckBusy = false;
        window.location.href = `${window.location.pathname}?deck=${encodeURIComponent(data.slug)}#1`;
      } catch {
        createDeckBusy = false;
        createDeckError = t('serverError');
        renderModalsOnly();
      }
    });
  }

  function render() {
    document.title = `${t('launcherTitle')} - ${BRAND_CONFIG.pageTitleSuffix}`;
    const logoUrl = getLogoForTheme(activeTheme);
    const totalAll = getAllUnifiedItems().length;
    const pinnedSet = new Set(pinnedIds);

    rootEl.innerHTML = `
      <div class="dash-shell ${mobileSidebarOpen ? 'is-sidebar-open' : ''}">
        <aside class="dash-sidebar" aria-label="Workspace Navigation">
          <div class="dash-brand-head">
            <img class="dash-brand-logo" src="${logoUrl}" alt="${escapeHtml(BRAND_CONFIG.name)}">
            <div class="dash-brand-text">
              <strong class="dash-brand-name">${escapeHtml(BRAND_CONFIG.name)}</strong>
              <span class="dash-brand-sub">${escapeHtml(t('dashWorkspaceSub', { n: totalAll }))}</span>
            </div>
          </div>

          <div class="dash-search-wrap">
            <span class="dash-search-ico" aria-hidden="true">${DASH_SVG.search}</span>
            <input
              type="search"
              id="dash-search-input"
              class="dash-search-input"
              value="${escapeHtml(searchQuery)}"
              placeholder="${escapeHtml(t('dashSearchPh'))}"
              autocomplete="off"
            >
            <kbd class="dash-search-kbd">Ctrl K</kbd>
          </div>

          <nav class="dash-quick-nav" aria-label="Quick Links">
            <button type="button" class="dash-nav-btn ${!openFolder && !searchQuery.trim() ? 'is-active' : ''}" data-nav-home>
              <span class="dash-nav-ico">${DASH_SVG.home}</span>
              <span>${escapeHtml(t('dashHome'))}</span>
            </button>
            <button type="button" class="dash-nav-btn" data-nav-classes>
              <span class="dash-nav-ico">${DASH_SVG.classes}</span>
              <span>${escapeHtml(t('clsNavLabel'))}</span>
            </button>
            <label class="dash-nav-btn" title="${escapeHtml(t('openDocumentTitle'))}">
              <span class="dash-nav-ico">${DASH_SVG.fileOpen}</span>
              <span>${escapeHtml(t('openDocument').replace(/^\+\s*/, ''))}</span>
              <input type="file" id="local-pdf-input" accept=".pdf,.docx,.doc,.pptx,.ppt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden>
            </label>
          </nav>

          <div class="dash-sidebar-creates" aria-label="Quick Create">
            <button type="button" class="dash-create-btn" data-sidebar-create-deck title="${escapeHtml(t('newDeckTitle'))}">
              <span class="dash-create-ico">${DASH_SVG.plus}</span>
              <span>${escapeHtml(t('newDeck').replace(/^\+\s*/, ''))}</span>
            </button>
            <button type="button" class="dash-create-btn" data-sidebar-create-note title="${escapeHtml(t('newNoteTitle'))}">
              <span class="dash-create-ico">${DASH_SVG.plus}</span>
              <span>${escapeHtml(t('newNote').replace(/^\+\s*/, ''))}</span>
            </button>
            <button type="button" class="dash-create-btn" data-sidebar-create-board title="${escapeHtml(t('newBoardTitle'))}">
              <span class="dash-create-ico">${DASH_SVG.plus}</span>
              <span>${escapeHtml(t('newBoard').replace(/^\+\s*/, ''))}</span>
            </button>
            <label class="dash-create-btn pdf-upload-btn ${uploadingDocs ? 'is-busy' : ''}" id="doc-add-label" title="${escapeHtml(t('addDocumentTitle'))}">
              <span class="dash-create-ico">${DASH_SVG.plus}</span>
              <span id="doc-add-label-text">${escapeHtml(uploadStatusText || t('addDocument').replace(/^\+\s*/, ''))}</span>
              <input type="file" id="ebook-add-input" accept=".pdf,.docx,.doc,.pptx,.ppt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation" multiple hidden ${uploadingDocs ? 'disabled' : ''}>
            </label>
          </div>

          <div class="dash-tree-head">
            <span>${escapeHtml(t('dashLibraryHead'))}</span>
            <button type="button" class="dash-tree-add-btn" data-action="open-create-folder" title="${escapeHtml(t('createNewFolderTitle'))}">
              ${DASH_SVG.plus}
            </button>
          </div>

          <div class="dash-tree" role="tree" aria-label="${escapeHtml(t('dashLibraryHead'))}">
            ${FOLDERS.map((folder) => {
              const disp = resolveToolFolderDisplay(folder);
              const hasSubs = Array.isArray(folder.subfolders) && folder.subfolders.length > 0;
              const isExpanded = expandedTreeId === folder.id;
              const isRowActive = openFolder === folder.id && !openSubfolder && !searchQuery.trim();
              const tone = getFolderTone(folder);
              const count = getFolderTotalItemsCount(folder);
              const isPin = pinnedSet.has(folder.id);

              return `
                <div class="dash-tree-group ${isExpanded ? 'is-expanded' : ''}" data-tree-group="${escapeHtml(folder.id)}">
                  <div class="dash-tree-row ${isRowActive ? 'is-active' : ''}">
                    ${
                      hasSubs
                        ? `<button type="button" class="dash-tree-chevron" data-tree-toggle="${escapeHtml(folder.id)}" aria-expanded="${isExpanded}" aria-label="Toggle">${DASH_SVG.chevron}</button>`
                        : `<span class="dash-tree-chevron-gap" aria-hidden="true"></span>`
                    }
                    <button type="button" class="dash-tree-main-btn" data-tree-folder="${escapeHtml(folder.id)}">
                      <span class="dash-tree-ico is-tone-${tone}">${getFolderIconSvg(folder)}</span>
                      <span class="dash-tree-label">${escapeHtml(disp.title)}</span>
                      <span class="dash-tree-count" data-tree-count="${escapeHtml(folder.id)}">${count}</span>
                    </button>
                    <button type="button" class="dash-tree-pin ${isPin ? 'is-pinned' : ''}" data-pin-folder="${escapeHtml(folder.id)}" title="${escapeHtml(isPin ? t('dashUnpinTitle') : t('dashPinTitle'))}">
                      ${DASH_SVG.pin}
                    </button>
                  </div>
                  ${
                    hasSubs
                      ? `<div class="dash-tree-accordion">
                          <div class="dash-tree-accordion-inner">
                            <div class="dash-tree-children">
                              ${folder.subfolders
                                .map((sf) => {
                                  const isSubActive =
                                    openFolder === folder.id && openSubfolder === sf.id && !searchQuery.trim();
                                  return `
                                    <button
                                      type="button"
                                      class="dash-tree-sub ${isSubActive ? 'is-active' : ''}"
                                      data-tree-parent="${escapeHtml(folder.id)}"
                                      data-tree-sub="${escapeHtml(sf.id)}"
                                    >
                                      <span class="dash-tree-sub-ico">${FOLDER_ICON_BY_ID.folder}</span>
                                      <span class="dash-tree-label">${escapeHtml(sf.title)}</span>
                                      <span class="dash-tree-count">${sf.items.length}</span>
                                    </button>
                                  `;
                                })
                                .join('')}
                            </div>
                          </div>
                        </div>`
                      : ''
                  }
                </div>
              `;
            }).join('')}
          </div>

          <div class="dash-sidebar-foot">
            <button
              type="button"
              class="dash-nav-btn dash-apollo-btn apollo-trigger-btn"
              data-action="toggle-apollo"
              title="${escapeHtml(t('apolloTitle'))}"
              aria-label="${escapeHtml(t('apolloFull'))}"
              aria-expanded="${apolloCopilot?.isOpen?.() ? 'true' : 'false'}"
            >
              <span class="dash-nav-ico">${DASH_SVG.apollo}</span>
              <span class="apollo-lbl-full">${escapeHtml(t('apolloFull'))}</span>
              <span class="apollo-lbl-mid">${escapeHtml(t('apolloShort'))}</span>
              <span class="apollo-trigger-dot" aria-hidden="true"></span>
            </button>
          </div>
        </aside>

        <div class="dash-backdrop" data-action="close-mobile-sidebar"></div>

        <div class="dash-main-col">
          <header class="dash-topbar">
            <div class="dash-topbar-left">
              <button type="button" class="dash-menu-btn" data-action="toggle-mobile-sidebar" aria-label="Menu">☰</button>
              <nav class="dash-breadcrumb" id="dash-breadcrumb" aria-label="Breadcrumb"></nav>
            </div>
            <div class="dash-topbar-right">
              ${renderLangToggleButton({ id: 'launcher-lang-btn' })}
              <button
                type="button"
                class="ctrl-btn ctrl-btn-icon ${gridOn ? 'is-active' : ''}"
                data-action="toggle-grid"
                title="${escapeHtml(t('gridBgTitle'))}"
                aria-label="Grid Background"
              >G</button>
              <div class="theme-swatch-row" role="group" aria-label="Palette">
                ${THEMES.map(
                  (tItem) => `
                  <button
                    type="button"
                    class="theme-swatch-btn ${activeTheme === tItem.id ? 'is-active' : ''}"
                    data-theme="${tItem.id}"
                    style="--sw-accent: ${tItem.accent}; --sw-paper: ${tItem.paper};"
                    title="${escapeHtml(tItem.label)}"
                    aria-label="${escapeHtml(tItem.label)}"
                  ></button>`
                ).join('')}
              </div>
            </div>
          </header>

          <main class="dash-workspace" id="dash-workspace"></main>
        </div>
      </div>
      <div id="dash-modals-slot"></div>
    `;

    rootEl.querySelector('[data-action="toggle-lang"]')?.addEventListener('click', () => {
      toggleLang();
    });
    rootEl.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTheme = applyTheme(btn.dataset.theme);
        render();
      });
    });
    rootEl.querySelector('[data-action="toggle-grid"]')?.addEventListener('click', () => {
      gridOn = applyGrid(!gridOn);
      render();
    });

    rootEl.querySelector('[data-action="toggle-mobile-sidebar"]')?.addEventListener('click', () => {
      mobileSidebarOpen = !mobileSidebarOpen;
      rootEl.querySelector('.dash-shell')?.classList.toggle('is-sidebar-open', mobileSidebarOpen);
    });
    rootEl.querySelector('[data-action="close-mobile-sidebar"]')?.addEventListener('click', () => {
      mobileSidebarOpen = false;
      rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
    });
    rootEl.querySelector('[data-action="toggle-apollo"]')?.addEventListener('click', () => {
      mobileSidebarOpen = false;
      rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
      apolloCopilot?.toggle();
    });

    rootEl.querySelector('[data-nav-home]')?.addEventListener('click', () => {
      openFolder = null;
      openSubfolder = null;
      searchQuery = '';
      mobileSidebarOpen = false;
      rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
      const inp = rootEl.querySelector('#dash-search-input');
      if (inp) inp.value = '';
      syncSidebarTreeClasses();
      renderWorkspace();
    });

    rootEl.querySelector('[data-nav-classes]')?.addEventListener('click', () => {
      mobileSidebarOpen = false;
      rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
      onOpenClasses?.('');
    });

    rootEl.querySelector('#local-pdf-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) onOpenLocalPdf?.(file);
    });

    rootEl.querySelector('[data-sidebar-create-deck]')?.addEventListener('click', () => {
      const activeDeckFolder = FOLDERS.find((f) => f.id === openFolder && !f.isToolFolder) || FOLDERS.find((f) => f.id === 'slide-decks');
      const defSub =
        activeDeckFolder && openSubfolder && activeDeckFolder.subfolders?.some((sf) => sf.id === openSubfolder)
          ? openSubfolder
          : activeDeckFolder?.subfolders?.[0]?.id || '';
      createDeckTarget = {
        folderId: activeDeckFolder?.id || 'slide-decks',
        subfolderId: defSub
      };
      createDeckError = '';
      createDeckBusy = false;
      renderModalsOnly();
      rootEl.querySelector('#cf-deck-title-input')?.focus();
    });

    rootEl.querySelector('[data-sidebar-create-note]')?.addEventListener('click', () => {
      createNoteOpen = true;
      createNoteError = '';
      createNoteBusy = false;
      renderModalsOnly();
      rootEl.querySelector('#cf-note-title-input')?.focus();
    });

    rootEl.querySelector('[data-sidebar-create-board]')?.addEventListener('click', () => {
      createBoardOpen = true;
      createBoardError = '';
      createBoardBusy = false;
      renderModalsOnly();
      rootEl.querySelector('#cf-board-title-input')?.focus();
    });

    rootEl.querySelector('#ebook-add-input')?.addEventListener('change', async (e) => {
      const inputEl = e.currentTarget;
      const files = Array.from(inputEl.files || []);
      if (files.length === 0 || uploadingDocs) return;
      uploadingDocs = true;
      let addedCount = 0;
      try {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const isOffice = /\.(docx|doc|pptx|ppt)$/i.test(file.name);
          const progressSuffix = files.length > 1 ? ` (${i + 1}/${files.length})` : '';
          uploadStatusText = `${isOffice ? t('converting') : t('uploading')}${progressSuffix}...`;
          const labelText = rootEl.querySelector('#doc-add-label-text');
          if (labelText) labelText.textContent = uploadStatusText;
          const resp = await fetch('/@api/documents/add', {
            method: 'POST',
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'X-Doc-Filename': encodeURIComponent(file.name),
              'X-Doc-Title': encodeURIComponent(file.name.replace(/\.(pdf|docx|doc|pptx|ppt)$/i, ''))
            },
            body: file
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            window.alert(data.error || `Cannot add "${file.name}".`);
            break;
          }
          addedCount += 1;
        }
      } catch {
        window.alert(t('serverError'));
      } finally {
        uploadingDocs = false;
        uploadStatusText = '';
        inputEl.value = '';
        const freshBooks = await fetchAllCourseBooks();
        if (!unmounted) {
          const docsFolder = FOLDERS.find((f) => f.id === 'course-books');
          if (docsFolder) {
            docsFolder.items = mapCourseBookItems(freshBooks);
            if (addedCount > 0) {
              folderPages['course-books'] = Math.max(1, Math.ceil(docsFolder.items.length / ITEMS_PER_PAGE));
            }
          }
          syncSidebarCounts();
          const labelText = rootEl.querySelector('#doc-add-label-text');
          if (labelText) labelText.textContent = t('addDocument').replace(/^\+\s*/, '');
          renderWorkspace();
        }
      }
    });

    rootEl.querySelector('[data-action="open-create-folder"]')?.addEventListener('click', () => {
      createModalOpen = true;
      createError = '';
      createBusy = false;
      renderModalsOnly();
      rootEl.querySelector('#cf-title-input')?.focus();
    });

    rootEl.querySelector('#dash-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      searchPage = 1;
      syncSidebarTreeClasses();
      renderWorkspace();
    });

    rootEl.querySelectorAll('[data-tree-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.treeToggle;
        expandedTreeId = expandedTreeId === id ? null : id;
        syncSidebarTreeClasses();
      });
    });

    rootEl.querySelectorAll('[data-tree-folder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.treeFolder;
        const folderObj = FOLDERS.find((f) => f.id === id);
        const hasSubs = Boolean(folderObj?.subfolders?.length);

        if (openFolder === id && !openSubfolder && hasSubs) {
          expandedTreeId = expandedTreeId === id ? null : id;
          syncSidebarTreeClasses();
          return;
        }

        openFolder = id;
        openSubfolder = null;
        expandedTreeId = hasSubs ? id : null;
        searchQuery = '';
        mobileSidebarOpen = false;
        rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
        const inp = rootEl.querySelector('#dash-search-input');
        if (inp && inp.value) inp.value = '';
        syncSidebarTreeClasses();
        renderWorkspace();
      });
    });

    rootEl.querySelectorAll('[data-tree-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const parentId = btn.dataset.treeParent;
        const subId = btn.dataset.treeSub;
        openFolder = parentId;
        openSubfolder = subId;
        expandedTreeId = parentId;
        searchQuery = '';
        mobileSidebarOpen = false;
        rootEl.querySelector('.dash-shell')?.classList.remove('is-sidebar-open');
        const inp = rootEl.querySelector('#dash-search-input');
        if (inp && inp.value) inp.value = '';
        syncSidebarTreeClasses();
        renderWorkspace();
      });
    });

    rootEl.querySelectorAll('.dash-sidebar [data-pin-folder]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePinFolder(btn.dataset.pinFolder);
      });
    });

    renderWorkspace();
    renderModalsOnly();
  }

  function handleDashKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const inp = rootEl.querySelector('#dash-search-input');
      if (inp) {
        inp.focus();
        inp.select();
      }
      return;
    }
    if (e.key === 'Escape' && document.activeElement?.id === 'dash-search-input' && searchQuery) {
      e.preventDefault();
      searchQuery = '';
      document.activeElement.value = '';
      syncSidebarTreeClasses();
      renderWorkspace();
    }
  }

  let unmounted = false;
  render();
  apolloCopilot?.setContext({
    kind: 'library',
    label: 'Library',
    getSnapshot: () => ({
      mode: 'library',
      activeFolder: openFolder || 'all',
      activeSubfolder: openSubfolder || null,
      searchQuery: searchQuery.trim()
    }),
    onApplyAction: null
  });
  window.addEventListener('keydown', handleDashKeydown);

  fetchAllBoards().then((freshBoards) => {
    if (unmounted) return;
    const wbFolder = FOLDERS.find((f) => f.id === 'whiteboards');
    if (wbFolder) {
      wbFolder.items = mapBoardItems(freshBoards);
      syncSidebarCounts();
      renderWorkspace();
    }
  });

  fetchAllCourseBooks().then((freshBooks) => {
    if (unmounted) return;
    const docsFolder = FOLDERS.find((f) => f.id === 'course-books');
    if (docsFolder) {
      docsFolder.items = mapCourseBookItems(freshBooks);
      syncSidebarCounts();
      renderWorkspace();
    }
  });

  fetchAllNotes().then((freshNotes) => {
    if (unmounted) return;
    const notesFolder = FOLDERS.find((f) => f.id === 'notes');
    if (notesFolder) {
      notesFolder.items = mapNoteItems(freshNotes);
      syncSidebarCounts();
      renderWorkspace();
    }
  });

  const unsubLang = onLangChange(() => {
    if (!unmounted) render();
  });

  return function unmountLauncher() {
    unmounted = true;
    widgetsCtrl.unmount();
    window.removeEventListener('keydown', handleDashKeydown);
    unsubLang();
  };
}
