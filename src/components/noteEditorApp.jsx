import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, BubbleMenu, useEditor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { t, onLangChange } from '../lib/i18n.js';
import { THEMES, applyGrid, applyTheme, getSavedGrid, getSavedTheme } from '../lib/themes.js';
import { createEmptyNotePage } from '../lib/notes.js';
import { getVisualLineRangeAtY, isInLeftSelectionGutter } from '../lib/noteLineSelection.js';
import { createNoteExtensions, extractPageSummary, renderNotePageHtml, sanitizeNoteDoc } from './noteExtensions.jsx';

const A4_BASE_W = 794;
const A4_BASE_H = 1123;

const STUDIO_FONTS = {
  inter: { key: 'inter', label: 'Inter', css: 'var(--font-sans)' },
  playfair: { key: 'playfair', label: 'Playfair Display', css: 'var(--font-serif)' }
};

const NOTE_SVG = {
  back: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 3.5 5.5 8l4.5 4.5" />
    </svg>
  ),
  chevronDown: (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 4.5 3 3 3-3" />
    </svg>
  ),
  focus: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.5 2.5H3.2a.7.7 0 0 0-.7.7v2.3M10.5 2.5h2.3a.7.7 0 0 1 .7.7v2.3M5.5 13.5H3.2a.7.7 0 0 1-.7-.7v-2.3M10.5 13.5h2.3a.7.7 0 0 0 .7-.7v-2.3" />
      <rect x="5" y="5" width="6" height="6" rx="1" />
    </svg>
  ),
  apollo: (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M9 2.2 10.6 6.8 15.2 8.4l-4.6 1.6L9 14.6l-1.6-4.6L2.8 8.4l4.6-1.6L9 2.2Z" />
      <circle cx="14.2" cy="14" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  ),
  plusCircle: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 5.4v5.2M5.4 8h5.2" />
    </svg>
  ),
  sliders: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 3.5h7M8 3.5v9" />
    </svg>
  ),
  bold: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 3.2h4.2a2.4 2.4 0 0 1 0 4.8H4.5V3.2Zm0 4.8h4.7a2.5 2.5 0 0 1 0 5H4.5V8Z" />
    </svg>
  ),
  italic: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.8 3.2h4.6M4.6 12.8h4.6M9.4 3.2 6.6 12.8" />
    </svg>
  ),
  strike: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5.2c0-1.2-1.2-2-2.9-2-1.7 0-2.8.8-2.8 2 0 .9.6 1.5 1.9 1.9M5 10.9c.2 1.2 1.4 2 3.1 2 1.8 0 3-.8 3-2.1 0-.7-.4-1.2-1.1-1.6M2.8 8h10.4" />
    </svg>
  ),
  underline: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 3.2v4.6a3.5 3.5 0 0 0 7 0V3.2M3.5 13.2h9" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.6 10.2H4.8a2.2 2.2 0 1 1 0-4.4h1.8m2.8 0h1.8a2.2 2.2 0 1 1 0 4.4H9.4M5.8 8h4.4" />
    </svg>
  ),
  bulletList: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <circle cx="3.2" cy="4.2" r=".8" fill="currentColor" stroke="none" />
      <circle cx="3.2" cy="8" r=".8" fill="currentColor" stroke="none" />
      <circle cx="3.2" cy="11.8" r=".8" fill="currentColor" stroke="none" />
      <path d="M6.2 4.2h7M6.2 8h7M6.2 11.8h7" />
    </svg>
  ),
  orderedList: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.6 3.5h1.2v3M2.4 9.5c.3-.5 1.4-.5 1.5.3 0 .8-1.5 1.3-1.5 2.1h1.6M6.5 4.5h6.8M6.5 8h6.8M6.5 11.5h6.8" />
    </svg>
  ),
  taskList: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.2" y="3" width="3.5" height="3.5" rx=".9" />
      <path d="m2.9 11.2 1 1 1.9-2M7.6 4.7h5.8M7.6 11.2h5.8" />
    </svg>
  ),
  quote: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <path d="M3 4v8M6.5 4.8h6.5M6.5 8h5M6.5 11.2h6.5" />
    </svg>
  ),
  codeBlock: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2.8" width="12" height="10.4" rx="2" />
      <path d="m6.2 6.2-1.8 1.8 1.8 1.8M9.8 6.2l1.8 1.8-1.8 1.8" />
    </svg>
  ),
  table: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.6" />
      <path d="M2.2 6.3h11.6M2.2 9.7h11.6M6.1 6.3v6.9M10 6.3v6.9" />
    </svg>
  ),
  image: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.8" />
      <circle cx="5.6" cy="6" r="1" />
      <path d="m3.3 12 3.4-3.3 2.3 2.1 2-2 2.4 3.2" />
    </svg>
  ),
  math: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.2 4V3.2H4.2L8.4 8l-4.2 4.8h8V12" />
    </svg>
  ),
  undo: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.6 5.2 2.3 7.5l2.3 2.3" />
      <path d="M2.5 7.5h6.7a3.6 3.6 0 0 1 0 7.2H7" />
    </svg>
  ),
  redo: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11.4 5.2 13.7 7.5l-2.3 2.3" />
      <path d="M13.5 7.5H6.8a3.6 3.6 0 0 0 0 7.2H9" />
    </svg>
  ),
  clear: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6.5 3.3 6.2 6.2-3 3H5.1L2.7 10l3.8-6.7Z" />
      <path d="M8.8 12.5h4.6" />
    </svg>
  ),
  highlight: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9.6 3.2 3.2 3.2-5.4 5.4-3.4.6.6-3.4 5-5.8Z" />
      <path d="M3 13.5h10" />
    </svg>
  ),
  textPara: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 3.6h9M8 3.6v9.2" />
    </svg>
  ),
  h1: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.8 4v8M7.8 4v8M2.8 8h5M11.3 6.2 12.8 5v7" />
    </svg>
  ),
  h2: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.4 4v8M7.2 4v8M2.4 8h4.8M10.2 6.6a1.7 1.7 0 0 1 3.3.5c0 1.4-3.3 2.7-3.3 4.4h3.5" />
    </svg>
  ),
  toggleChevron: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.2" y="3.2" width="11.6" height="9.6" rx="2" />
      <path d="m6 6.8 3.2 1.2L6 9.2" />
    </svg>
  ),
  alignLeft: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <path d="M2.5 4h11M2.5 6.8h7.5M2.5 9.6h11M2.5 12.4h7.5" />
    </svg>
  ),
  alignCenter: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <path d="M2.5 4h11M4.3 6.8h7.4M2.5 9.6h11M4.3 12.4h7.4" />
    </svg>
  ),
  alignRight: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <path d="M2.5 4h11M6 6.8h7.5M2.5 9.6h11M6 12.4h7.5" />
    </svg>
  ),
  alignJustify: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
      <path d="M2.5 4h11M2.5 6.8h11M2.5 9.6h11M2.5 12.4h11" />
    </svg>
  ),
  calloutBox: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.2" y="3" width="11.6" height="10" rx="2" />
      <path d="M8 7v3.4M8 5.2h.01" />
    </svg>
  ),
  present: (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M4.5 3.4a.7.7 0 0 1 1-.6l7.5 4.6a.7.7 0 0 1 0 1.2l-7.5 4.6a.7.7 0 0 1-1-.6V3.4Z" />
    </svg>
  )
};

const COLOR_ROW_TEXT = [
  { label: 'Default', value: '' },
  { label: 'Slate', value: '#475569' },
  { label: 'Violet', value: '#6366F1' },
  { label: 'Blue', value: '#2563EB' },
  { label: 'Green', value: '#059669' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Red', value: '#DC2626' }
];

const COLOR_ROW_PASTEL_BG = [
  { label: 'None', value: '' },
  { label: 'Lavender', value: '#EDE9FE' },
  { label: 'Sky', value: '#E0F2FE' },
  { label: 'Mint', value: '#D1FAE5' },
  { label: 'Rose', value: '#FFE4E6' },
  { label: 'Peach', value: '#FFEDD5' },
  { label: 'Butter', value: '#FEF3C7' }
];

const COLOR_ROW_STRONG_BG = [
  { label: 'Ink', value: '#1E293B' },
  { label: 'Indigo', value: '#6366F1' },
  { label: 'Cobalt', value: '#2563EB' },
  { label: 'Emerald', value: '#047857' },
  { label: 'Crimson', value: '#C60C30' },
  { label: 'Tangerine', value: '#EA580C' },
  { label: 'Gold', value: '#EAB308' }
];

const FONT_SIZE_OPTIONS = ['12px', '13px', '14px', '15px', '16px', '18px', '20px', '24px', '28px'];

function createPageId() {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function NoteEditorApp({
  slug,
  initialMeta,
  initialDoc,
  initialMode = 'edit',
  initialPage = 1,
  onBackToLauncher,
  onControllerBind,
  apolloCopilot = null
}) {
  const [mode, setMode] = useState(initialMode === 'present' ? 'present' : 'edit');
  const [title, setTitle] = useState(initialMeta?.title || slug);
  const [subtitle] = useState(initialMeta?.subtitle || '');
  const [updatedAt, setUpdatedAt] = useState(initialMeta?.updatedAt || initialMeta?.createdAt || '');
  const [docFont, setDocFont] = useState(() => (initialDoc?.fontFamily === 'playfair' ? 'playfair' : 'inter'));
  const [pages, setPages] = useState(() =>
    Array.isArray(initialDoc?.pages) && initialDoc.pages.length > 0
      ? initialDoc.pages.map((p) => ({ ...p, content: sanitizeNoteDoc(p.content) }))
      : [createEmptyNotePage('p-1', initialMeta?.title || '')]
  );
  const [activePageIdx, setActivePageIdx] = useState(() =>
    Math.max(0, Math.min((initialDoc?.pages?.length || 1) - 1, initialPage - 1))
  );
  const [focusMode, setFocusMode] = useState(false);
  const [leftTab, setLeftTab] = useState('outline'); // 'outline' | 'pages'
  const [rightTab, setRightTab] = useState('insert'); // 'insert' | 'format'
  const [lineSpacing, setLineSpacing] = useState('normal'); // 'compact' | 'normal' | 'relaxed'
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'unsaved' | 'error'
  const [activeTheme, setActiveTheme] = useState(() => applyTheme(getSavedTheme('du-kich')));
  const [gridOn, setGridOn] = useState(() => applyGrid(getSavedGrid(true)));
  const [presentZoom, setPresentZoom] = useState(1.0);
  const [presentFitScale, setPresentFitScale] = useState(0.75);
  const [gridViewOpen, setGridViewOpen] = useState(false);
  const [hoverTableCell, setHoverTableCell] = useState({ r: 0, c: 0 });
  const [overflowMap, setOverflowMap] = useState({});
  const [railTip, setRailTip] = useState(null); // { text, top, right } on narrow icon-rail hover
  const [openMenu, setOpenMenu] = useState(null); // null | { kind: 'font' | 'style' | 'size', top, left, minWidth }
  const [customLeftW, setCustomLeftW] = useState(null);
  const [customRightW, setCustomRightW] = useState(null);
  const [resizingSide, setResizingSide] = useState(null); // null | 'left' | 'right'
  const [marginHover, setMarginHover] = useState(false);
  const [, setLangTick] = useState(0);
  const [, setToolbarTick] = useState(0);

  const extensions = useMemo(() => createNoteExtensions({ placeholder: t('notePlaceholder') }), []);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const activeIdxRef = useRef(activePageIdx);
  activeIdxRef.current = activePageIdx;
  const titleRef = useRef(title);
  titleRef.current = title;
  const docFontRef = useRef(docFont);
  docFontRef.current = docFont;
  const pageSummariesRef = useRef([]);
  const syncingEditorRef = useRef(false);
  const saveTimerRef = useRef(null);
  const dirtyRef = useRef(false);
  const marginDragRef = useRef(false);
  const marginCleanupRef = useRef(null);

  const fileInputRef = useRef(null);
  const stageEditRef = useRef(null);
  const activeSheetRef = useRef(null);
  const leftPaneRef = useRef(null);
  const rightPaneRef = useRef(null);
  const presentStageRef = useRef(null);
  const presentScrollRef = useRef(null);
  const presentPagesWrapRef = useRef(null);
  const presentSheetRef = useRef(null);
  const presentFooterSlotRef = useRef(null);

  useEffect(() => onLangChange(() => setLangTick((n) => n + 1)), []);

  const isManualIconRail = customRightW !== null && customRightW < 96;

  const showRailTip = useCallback(
    (text, e) => {
      if (typeof window === 'undefined' || !text) return;
      if (window.innerWidth > 920 && !isManualIconRail) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setRailTip({
        text,
        top: rect.top + rect.height / 2,
        right: window.innerWidth - rect.left + 8
      });
    },
    [isManualIconRail]
  );

  const hideRailTip = useCallback(() => setRailTip(null), []);

  const toggleToolbarMenu = useCallback((kind, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenMenu((prev) => {
      if (prev && prev.kind === kind) return null;
      const desiredW = kind === 'font' ? 176 : kind === 'style' ? 128 : 78;
      const maxLeft = typeof window !== 'undefined' ? window.innerWidth - desiredW - 10 : rect.left;
      return {
        kind,
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(maxLeft, rect.left)),
        minWidth: Math.max(rect.width, desiredW)
      };
    });
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (e) => {
      if (e.target?.closest?.('.note-tb-popover, .note-tb-dd-btn')) return;
      setOpenMenu(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    const closeMenu = () => setOpenMenu(null);
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', closeMenu);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', closeMenu);
    };
  }, [openMenu]);

  const startPaneResize = useCallback(
    (side, e) => {
      if (focusMode || e.button !== 0) return;
      e.preventDefault();
      setOpenMenu(null);
      setRailTip(null);
      const startX = e.clientX;
      const el = side === 'left' ? leftPaneRef.current : rightPaneRef.current;
      const startW = el ? el.getBoundingClientRect().width : side === 'left' ? 218 : 236;
      setResizingSide(side);

      const onMove = (mv) => {
        const dx = mv.clientX - startX;
        if (side === 'left') {
          const next = Math.max(132, Math.min(340, Math.round(startW + dx)));
          setCustomLeftW(next);
        } else {
          const next = Math.max(58, Math.min(340, Math.round(startW - dx)));
          setCustomRightW(next);
        }
      };

      const onUp = () => {
        setResizingSide(null);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [focusMode]
  );

  const persistNote = useCallback(
    async (explicitPages = null, explicitTitle = null, explicitFont = null) => {
      const nextPages = explicitPages || pagesRef.current;
      const nextTitle = (explicitTitle ?? titleRef.current).trim() || slug;
      const nextFont = explicitFont ?? docFontRef.current;
      setSaveState('saving');
      try {
        const resp = await fetch('/@api/notes/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug,
            title: nextTitle,
            subtitle,
            doc: {
              version: 1,
              pageStyle: 'a4',
              fontFamily: nextFont,
              pages: nextPages
            }
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          setSaveState('error');
          return false;
        }
        dirtyRef.current = false;
        if (data.updatedAt) setUpdatedAt(data.updatedAt);
        setSaveState('saved');
        return true;
      } catch {
        setSaveState('error');
        return false;
      }
    },
    [slug, subtitle]
  );

  const scheduleSave = useCallback(
    (nextPages = null, nextTitle = null, nextFont = null) => {
      dirtyRef.current = true;
      setSaveState('unsaved');
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        persistNote(nextPages, nextTitle, nextFont);
      }, 750);
    },
    [persistNote]
  );

  const uploadAndInsertImage = useCallback(
    async (file, targetEditor) => {
      if (!file || !targetEditor) return;
      const mime = String(file.type || '').toLowerCase();
      if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/webp') {
        window.alert('Chỉ hỗ trợ ảnh PNG, JPG, WEBP.');
        return;
      }
      try {
        const resp = await fetch('/@api/notes/upload-image', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'X-Note-Slug': encodeURIComponent(slug),
            'X-Image-Filename': encodeURIComponent(file.name || 'pasted-image.png')
          },
          body: file
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data.ok && data.url) {
          targetEditor.chain().focus().setImage({ src: data.url }).run();
          return;
        }
      } catch {}
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          targetEditor.chain().focus().setImage({ src: reader.result }).run();
        }
      };
      reader.readAsDataURL(file);
    },
    [slug]
  );

  const editor = useEditor({
    extensions,
    content: pages[activePageIdx]?.content || { type: 'doc', content: [{ type: 'paragraph' }] },
    editorProps: {
      attributes: {
        class: 'dk-note-prosemirror'
      },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
        const imgItem = items.find((it) => it.type && allowedMimes.has(it.type.toLowerCase()));
        if (!imgItem) return false;
        const file = imgItem.getAsFile();
        if (!file) return false;
        event.preventDefault();
        uploadAndInsertImage(file, editor);
        return true;
      }
    },
    onUpdate: ({ editor: ed }) => {
      if (syncingEditorRef.current) return;
      const json = ed.getJSON();
      const idx = activeIdxRef.current;
      setPages((prev) => {
        if (!prev[idx]) return prev;
        const next = prev.map((p, i) => (i === idx ? { ...p, content: json } : p));
        pagesRef.current = next;
        scheduleSave(next, null, null);
        return next;
      });
    },
    onSelectionUpdate: () => setToolbarTick((n) => n + 1),
    onTransaction: ({ transaction }) => {
      if (transaction.storedMarksSet || transaction.selectionSet) {
        setToolbarTick((n) => n + 1);
      }
    }
  });

  useEffect(() => {
    if (mode !== 'edit' || !activeSheetRef.current) return;
    const el = activeSheetRef.current;
    const measure = () => {
      const pageId = pagesRef.current[activeIdxRef.current]?.id;
      if (!pageId) return;
      const isOver = el.scrollHeight > A4_BASE_H + 14;
      setOverflowMap((prev) => (prev[pageId] === isOver ? prev : { ...prev, [pageId]: isOver }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, activePageIdx, pages]);

  const switchToPage = useCallback(
    (nextIdx) => {
      const safeIdx = Math.max(0, Math.min(pagesRef.current.length - 1, nextIdx));
      if (safeIdx === activeIdxRef.current && editor) return;

      let updatedPages = pagesRef.current;
      if (editor && mode === 'edit') {
        const currentJson = editor.getJSON();
        const curIdx = activeIdxRef.current;
        if (updatedPages[curIdx]) {
          updatedPages = updatedPages.map((p, i) => (i === curIdx ? { ...p, content: currentJson } : p));
          pagesRef.current = updatedPages;
          setPages(updatedPages);
        }
      }

      activeIdxRef.current = safeIdx;
      setActivePageIdx(safeIdx);
      if (editor && updatedPages[safeIdx]) {
        syncingEditorRef.current = true;
        editor.commands.setContent(updatedPages[safeIdx].content, false);
        syncingEditorRef.current = false;
      }

      if (typeof window !== 'undefined') {
        const hash = `#${safeIdx + 1}`;
        if (window.location.hash !== hash) {
          window.history.replaceState(null, '', `${window.location.pathname}?note=${encodeURIComponent(slug)}${hash}`);
        }
      }
    },
    [editor, mode, slug]
  );

  const enterPresentMode = useCallback(() => {
    if (editor) {
      const currentJson = editor.getJSON();
      const idx = activeIdxRef.current;
      const nextPages = pagesRef.current.map((p, i) => (i === idx ? { ...p, content: currentJson } : p));
      pagesRef.current = nextPages;
      setPages(nextPages);
      clearTimeout(saveTimerRef.current);
      persistNote(nextPages, null, null);
    }
    setGridViewOpen(false);
    setRailTip(null);
    setMode('present');
  }, [editor, persistNote]);

  const enterEditMode = useCallback(() => {
    setGridViewOpen(false);
    setMode('edit');
  }, []);

  const addA4Page = useCallback(
    (afterIdx = pagesRef.current.length - 1) => {
      const basePages =
        editor && mode === 'edit'
          ? pagesRef.current.map((p, i) => (i === activeIdxRef.current ? { ...p, content: editor.getJSON() } : p))
          : pagesRef.current;
      const newPage = createEmptyNotePage(createPageId(), '');
      const insertPos = Math.max(0, Math.min(basePages.length, afterIdx + 1));
      const next = [...basePages.slice(0, insertPos), newPage, ...basePages.slice(insertPos)];
      pagesRef.current = next;
      setPages(next);
      activeIdxRef.current = insertPos;
      setActivePageIdx(insertPos);
      if (editor) {
        syncingEditorRef.current = true;
        editor.commands.setContent(newPage.content, false);
        syncingEditorRef.current = false;
        requestAnimationFrame(() => editor.commands.focus('start'));
      }
      scheduleSave(next, null, null);
    },
    [editor, mode, scheduleSave]
  );

  const deleteA4Page = useCallback(
    (idx) => {
      if (pagesRef.current.length <= 1) return;
      const next = pagesRef.current.filter((_, i) => i !== idx);
      const nextIdx = Math.max(
        0,
        Math.min(next.length - 1, idx >= activeIdxRef.current ? Math.max(0, activeIdxRef.current - 1) : activeIdxRef.current)
      );
      pagesRef.current = next;
      setPages(next);
      activeIdxRef.current = nextIdx;
      setActivePageIdx(nextIdx);
      if (editor && next[nextIdx]) {
        syncingEditorRef.current = true;
        editor.commands.setContent(next[nextIdx].content, false);
        syncingEditorRef.current = false;
      }
      scheduleSave(next, null, null);
    },
    [editor, scheduleSave]
  );

  const recomputePresentScale = useCallback(() => {
    const scrollEl = presentScrollRef.current;
    if (!scrollEl) return;
    const rect = scrollEl.getBoundingClientRect();
    const availH = Math.max(240, rect.height - 28);
    const availW = Math.max(240, rect.width - 36);
    const fit = Math.min(availH / A4_BASE_H, availW / A4_BASE_W);
    setPresentFitScale(Math.max(0.28, fit));
  }, []);

  useEffect(() => {
    recomputePresentScale();
    window.addEventListener('resize', recomputePresentScale);
    return () => window.removeEventListener('resize', recomputePresentScale);
  }, [recomputePresentScale, mode]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        clearTimeout(saveTimerRef.current);
        persistNote();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persistNote]);

  useEffect(() => {
    onControllerBind?.({
      mode,
      activePageIdx,
      totalPages: pages.length,
      pageId: pages[activePageIdx]?.id || 'p-1',
      title,
      activeTheme,
      gridOn,
      presentZoom,
      gridViewOpen,
      setMode: (nextM) => (nextM === 'present' ? enterPresentMode() : enterEditMode()),
      goToPage: (pNum) => switchToPage(pNum - 1),
      setTheme: (id) => {
        const next = applyTheme(id);
        setActiveTheme(next);
        return next;
      },
      toggleGrid: () => {
        const next = applyGrid(!gridOn);
        setGridOn(next);
        return next;
      },
      setZoom: (z) => setPresentZoom(Math.max(0.6, Math.min(2.5, Math.round(z * 100) / 100))),
      setGridViewOpen: (open) => setGridViewOpen(Boolean(open)),
      refs: {
        stageEl: presentStageRef.current,
        scrollArea: presentScrollRef.current,
        pagesWrap: presentPagesWrapRef.current,
        sheetEl: presentSheetRef.current,
        footerSlot: presentFooterSlotRef.current
      }
    });
  }, [
    onControllerBind,
    mode,
    activePageIdx,
    pages,
    title,
    activeTheme,
    gridOn,
    presentZoom,
    gridViewOpen,
    enterPresentMode,
    enterEditMode,
    switchToPage
  ]);

  useEffect(() => {
    document.body.className =
      mode === 'present' ? 'paper-grid mode-presenter mode-note is-present' : 'paper-grid mode-presenter mode-note is-edit';
    document.title = mode === 'present' ? `Pg. ${activePageIdx + 1}/${pages.length} - ${title}` : `${title} - Word Note`;
  }, [mode, activePageIdx, pages.length, title]);

  const pageSummaries = useMemo(
    () =>
      pages.map((p, idx) => {
        const info = extractPageSummary(p.content);
        return {
          idx,
          id: p.id,
          preview: info.preview || `${t('notePageLabel')} ${idx + 1}`,
          headings: info.headings
        };
      }),
    [pages]
  );
  pageSummariesRef.current = pageSummaries;

  const pageHtmlList = useMemo(() => pages.map((p) => renderNotePageHtml(p.content, extensions)), [pages, extensions]);

  useEffect(() => () => marginCleanupRef.current?.(), []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('apollo-dock-sync'));
    }
  }, [customLeftW, focusMode]);

  useEffect(() => {
    if (!apolloCopilot) return;
    apolloCopilot.setContext({
      kind: 'note',
      label: `Note · Pg ${activePageIdx + 1}/${pages.length}`,
      getSnapshot: () => {
        const hasSelection = Boolean(editor && !editor.state.selection.empty);
        let selectedText = '';
        if (hasSelection) {
          selectedText = editor.state.doc
            .textBetween(editor.state.selection.from, editor.state.selection.to, '\n')
            .slice(0, 4000);
        }
        const cursorBlockText = editor?.state?.selection?.$from?.parent?.textContent?.slice(0, 1000) || '';
        const currentPageText = editor ? editor.getText().slice(0, 8000) : '';
        return {
          mode: 'note',
          title: titleRef.current || slug,
          activePage: activePageIdx + 1,
          totalPages: pagesRef.current.length,
          isEmptyPage: currentPageText.trim().length === 0,
          hasSelection,
          selectedText,
          cursorBlockText,
          currentPageText,
          pagesOutline: pageSummariesRef.current.map((pg) => ({
            page: pg.idx + 1,
            preview: pg.preview,
            headings: pg.headings
          }))
        };
      },
      onApplyAction: (action) => {
        if (!editor || !action) return false;
        const { selection, doc } = editor.state;
        const { $from } = selection;

        if (action.type === 'insert_note_blocks') {
          if (action.mode === 'append') {
            return editor.chain().focus().insertContentAt(doc.content.size, action.nodes).run();
          }
          if (
            selection.empty &&
            $from.depth >= 1 &&
            $from.parent.isTextblock &&
            $from.parent.content.size > 0 &&
            $from.parentOffset === $from.parent.content.size
          ) {
            return editor.chain().focus().insertContentAt($from.after(1), action.nodes).run();
          }
          return editor.chain().focus().insertContent(action.nodes).run();
        }

        if (action.type === 'replace_selection_note') {
          if (!selection.empty) {
            return editor.chain().focus().insertContent(action.nodes).run();
          }
          if ($from.depth >= 1) {
            return editor
              .chain()
              .focus()
              .insertContentAt({ from: $from.before(1), to: $from.after(1) }, action.nodes)
              .run();
          }
          return editor.chain().focus().insertContent(action.nodes).run();
        }

        if (action.type === 'replace_page_note') {
          return editor
            .chain()
            .focus()
            .insertContentAt({ from: 0, to: doc.content.size }, action.nodes)
            .run();
        }

        return false;
      }
    });
  }, [apolloCopilot, editor, slug, activePageIdx, pages.length]);

  const currentHeadingVal = editor?.isActive('heading', { level: 1 })
    ? 'h1'
    : editor?.isActive('heading', { level: 2 })
      ? 'h2'
      : editor?.isActive('heading', { level: 3 })
        ? 'h3'
        : 'p';

  const activeTextStyle = (() => {
    if (!editor) return {};
    const stored = editor.state.storedMarks;
    if (stored && stored.length > 0) {
      const ts = stored.find((m) => m.type.name === 'textStyle');
      if (ts) return ts.attrs || {};
    }
    return editor.getAttributes('textStyle') || {};
  })();

  const currentFontSize = activeTextStyle.fontSize || '15px';
  const selFontRaw = String(activeTextStyle.fontFamily || '');
  const activeFontKey =
    selFontRaw.includes('serif') || selFontRaw.includes('Playfair')
      ? 'playfair'
      : selFontRaw.includes('sans') || selFontRaw.includes('Inter')
        ? 'inter'
        : docFont;

  const isInTable = Boolean(editor?.isActive('table'));

  const handleTitleInput = (e) => {
    const val = e.target.value;
    setTitle(val);
    titleRef.current = val;
    scheduleSave(null, val, null);
  };

  const handleFontChange = (nextKey) => {
    const chosen = STUDIO_FONTS[nextKey] || STUDIO_FONTS.inter;
    if (!editor) return;
    editor.chain().focus().setFontFamily(chosen.css).run();
    setToolbarTick((n) => n + 1);
  };

  const handleSheetMouseMove = useCallback(
    (e, isActive) => {
      if (!isActive || !editor || marginDragRef.current) return;
      const inGutter = isInLeftSelectionGutter(e.currentTarget, editor.view.dom, e.clientX, e.clientY);
      setMarginHover((prev) => (prev === inGutter ? prev : inGutter));
    },
    [editor]
  );

  const handleSheetMouseLeave = useCallback(() => {
    if (!marginDragRef.current) {
      setMarginHover(false);
    }
  }, []);

  const handleSheetMouseDown = useCallback(
    (e, isActive) => {
      if (!isActive || !editor || e.button !== 0) return;
      const sheetEl = e.currentTarget;
      if (!isInLeftSelectionGutter(sheetEl, editor.view.dom, e.clientX, e.clientY)) return;

      e.preventDefault();
      const hit = getVisualLineRangeAtY(editor, e.clientY);
      if (!hit) return;

      const applyDocRange = (anchorPos, headPos) => {
        const maxPos = editor.state.doc.content.size;
        const safeAnchor = Math.max(0, Math.min(maxPos, anchorPos));
        const safeHead = Math.max(0, Math.min(maxPos, headPos));
        const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, safeAnchor, safeHead));
        editor.view.dispatch(tr);
        editor.view.focus();
      };

      if (e.detail >= 3) {
        applyDocRange(0, editor.state.doc.content.size);
        return;
      }

      if (e.shiftKey && e.detail === 1) {
        const prevAnchor = editor.state.selection.anchor;
        if (hit.from >= prevAnchor) {
          applyDocRange(prevAnchor, hit.to);
        } else {
          applyDocRange(prevAnchor, hit.from);
        }
        return;
      }

      const blockMode = e.detail === 2;
      const anchorRange = blockMode
        ? { from: hit.blockFrom, to: hit.blockTo }
        : { from: hit.from, to: hit.to };

      applyDocRange(anchorRange.from, anchorRange.to);

      marginCleanupRef.current?.();
      marginDragRef.current = true;

      const onMove = (mv) => {
        const stageEl = stageEditRef.current;
        if (stageEl) {
          const sr = stageEl.getBoundingClientRect();
          if (mv.clientY < sr.top + 48) {
            stageEl.scrollTop -= Math.max(8, Math.round((sr.top + 48 - mv.clientY) * 0.45));
          } else if (mv.clientY > sr.bottom - 48) {
            stageEl.scrollTop += Math.max(8, Math.round((mv.clientY - (sr.bottom - 48)) * 0.45));
          }
        }

        const cur = getVisualLineRangeAtY(editor, mv.clientY);
        if (!cur) return;
        const curFrom = blockMode ? cur.blockFrom : cur.from;
        const curTo = blockMode ? cur.blockTo : cur.to;

        if (curFrom >= anchorRange.from) {
          applyDocRange(anchorRange.from, Math.max(anchorRange.to, curTo));
        } else {
          applyDocRange(Math.max(anchorRange.to, curTo), curFrom);
        }
      };

      const cleanup = (endEvt = null) => {
        marginDragRef.current = false;
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        marginCleanupRef.current = null;
        if (endEvt && activeSheetRef.current && editor?.view?.dom) {
          setMarginHover(
            isInLeftSelectionGutter(activeSheetRef.current, editor.view.dom, endEvt.clientX, endEvt.clientY)
          );
        } else {
          setMarginHover(false);
        }
      };

      const onUp = (upEvt) => cleanup(upEvt);

      marginCleanupRef.current = () => cleanup(null);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [editor]
  );

  const applyHeadingChange = (val) => {
    if (!editor) return;
    const ch = editor.chain().focus();
    if (val === 'h1') ch.setHeading({ level: 1 }).run();
    else if (val === 'h2') ch.setHeading({ level: 2 }).run();
    else if (val === 'h3') ch.setHeading({ level: 3 }).run();
    else ch.setParagraph().run();
  };

  const stepFontSize = (delta) => {
    if (!editor) return;
    const curNum = parseInt(currentFontSize, 10) || 15;
    const nextNum = Math.max(11, Math.min(36, curNum + delta));
    editor.chain().focus().setFontSize(`${nextNum}px`).run();
  };

  const promptInsertLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link')?.href || '';
    const url = window.prompt('Enter link URL (leave blank to remove):', prev);
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const href = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    editor.chain().focus().setLink({ href }).run();
  };

  const promptInsertMath = () => {
    if (!editor) return;
    const latex = window.prompt('Enter LaTeX formula (e.g. \\frac{a}{b} = c^2):', '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
    if (latex && latex.trim()) {
      editor.chain().focus().insertMathInline(latex.trim()).run();
    }
  };

  const presentScale = presentFitScale * presentZoom;
  const presentWrapW = Math.max(100, Math.floor(A4_BASE_W * presentScale));
  const presentWrapH = Math.max(140, Math.floor(A4_BASE_H * presentScale));

  return (
    <div
      className={`note-shell paper-grid ${mode === 'present' ? 'is-present' : 'is-edit'} ${
        focusMode ? 'is-focus-view' : ''
      } ${resizingSide ? 'is-resizing' : ''} is-spacing-${lineSpacing} ${
        docFont === 'playfair' ? 'is-font-playfair' : ''
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && editor) uploadAndInsertImage(file, editor);
        }}
      />

      {/* ROW 1: COMPACT TOPBAR (Back + Title + Page Meta + Save + Theme + Present) */}
      <header className="note-topbar" aria-label="Document Bar">
        <div className="note-topbar-left">
          <button
            type="button"
            className="note-top-ico"
            onClick={() => {
              clearTimeout(saveTimerRef.current);
              persistNote().finally(() => onBackToLauncher?.());
            }}
            title={t('backDecksTitle')}
          >
            {NOTE_SVG.back}
          </button>
          <input
            type="text"
            className="note-title-input"
            value={title}
            onChange={handleTitleInput}
            maxLength={100}
            aria-label="Note Title"
          />
          <span className="note-top-meta">
            {pages.length} {t('notePageLabel')}
            {updatedAt ? ` · ${updatedAt}` : ''}
          </span>
          <span className={`note-save-pill is-${saveState}`}>
            {saveState === 'saving'
              ? t('saving')
              : saveState === 'unsaved'
                ? t('unsaved')
                : saveState === 'error'
                  ? t('saveError')
                  : t('saved')}
          </span>
        </div>

        <div className="note-topbar-right">
          <div className="theme-swatch-row note-r-swatches" role="group" aria-label="Theme">
            {THEMES.map((th) => (
              <button
                key={th.id}
                type="button"
                className={`theme-swatch-btn ${activeTheme === th.id ? 'is-active' : ''}`}
                style={{ '--sw-accent': th.accent, '--sw-paper': th.paper }}
                title={th.label}
                onClick={() => setActiveTheme(applyTheme(th.id))}
              />
            ))}
          </div>
          <button
            type="button"
            className={`note-top-ico note-top-grid ${gridOn ? 'is-active' : ''}`}
            onClick={() => setGridOn(applyGrid(!gridOn))}
            title={t('gridBgTitle')}
          >
            G
          </button>
          <button
            type="button"
            className="note-top-apollo apollo-trigger-btn"
            onClick={() => apolloCopilot?.toggle()}
            title={t('apolloTitle')}
            aria-label={t('apolloFull')}
            aria-expanded={Boolean(apolloCopilot?.isOpen?.())}
          >
            {NOTE_SVG.apollo}
            <span className="apollo-lbl-full">{t('apolloFull')}</span>
            <span className="apollo-lbl-mid">{t('apolloShort')}</span>
          </button>
          <button type="button" className="note-present-cta" onClick={enterPresentMode}>
            {NOTE_SVG.present}
            <span>{t('notePresentMode')}</span>
          </button>
        </div>
      </header>

      {/* EDITOR 3-COLUMN WORKSPACE */}
      <div className="note-edit-workspace">
        {/* LEFT OUTLINE & PAGES PANE (Seamless floating column + drag-to-resize) */}
        <aside
          ref={leftPaneRef}
          className={`note-left-pane ${focusMode ? 'is-collapsed' : 'is-open'}`}
          style={customLeftW !== null && !focusMode ? { width: `${customLeftW}px` } : undefined}
          aria-label="Document Outline"
        >
          <div className="note-left-head">
            <div className="note-seg-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                className={`note-seg-tab ${leftTab === 'outline' ? 'is-active' : ''}`}
                onClick={() => setLeftTab('outline')}
              >
                {t('noteOutline')}
              </button>
              <button
                type="button"
                role="tab"
                className={`note-seg-tab ${leftTab === 'pages' ? 'is-active' : ''}`}
                onClick={() => setLeftTab('pages')}
              >
                {t('notePagesTab')}
              </button>
            </div>
          </div>

          <div className="note-left-scroll">
            {leftTab === 'outline' ? (
              <div className="note-outline-list">
                {pageSummaries.map((pg) => (
                  <div key={pg.id} className="note-outline-group">
                    <button
                      type="button"
                      className={`note-outline-pg ${pg.idx === activePageIdx ? 'is-active' : ''}`}
                      onClick={() => switchToPage(pg.idx)}
                    >
                      <span className="note-outline-pg-num">{String(pg.idx + 1).padStart(2, '0')}</span>
                      <span className="note-outline-pg-txt">{pg.preview}</span>
                    </button>
                    {pg.headings.map((h, hIdx) => (
                      <button
                        key={`${pg.id}-h-${hIdx}`}
                        type="button"
                        className={`note-outline-h is-lvl-${h.level}`}
                        onClick={() => switchToPage(pg.idx)}
                      >
                        {h.text}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="note-pages-list">
                {pageSummaries.map((pg) => (
                  <div key={pg.id} className={`note-page-nav-row ${pg.idx === activePageIdx ? 'is-active' : ''}`}>
                    <button type="button" className="note-page-nav-btn" onClick={() => switchToPage(pg.idx)}>
                      <span className="note-page-nav-num">A4 · {String(pg.idx + 1).padStart(2, '0')}</span>
                      <span className="note-page-nav-txt">{pg.preview}</span>
                    </button>
                    {pages.length > 1 ? (
                      <button
                        type="button"
                        className="note-page-del-btn"
                        onClick={() => deleteA4Page(pg.idx)}
                        title={t('delete')}
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="note-left-foot">
            <button type="button" className="note-add-page-btn" onClick={() => addA4Page(pages.length - 1)}>
              {t('noteAddPage')}
            </button>
            <div className="note-left-apollo-wrap">
              <button
                type="button"
                className="note-left-apollo-btn apollo-trigger-btn"
                onClick={() => apolloCopilot?.toggle()}
                title={t('apolloTitle')}
                aria-label={t('apolloFull')}
                aria-expanded={Boolean(apolloCopilot?.isOpen?.())}
              >
                {NOTE_SVG.apollo}
                <span className="apollo-lbl-full">{t('apolloFull')}</span>
                <span className="apollo-lbl-mid">{t('apolloShort')}</span>
                <span className="apollo-trigger-dot" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>

        <div
          className={`note-pane-resizer is-left ${focusMode ? 'is-hidden' : ''}`}
          onMouseDown={(e) => startPaneResize('left', e)}
          onDoubleClick={() => setCustomLeftW(null)}
          title="Drag to resize Outline (Double-click to reset)"
        />

        {/* CENTER COLUMN: HORIZONTAL TOOLBAR + A4 CANVAS */}
        <div className="note-center-col">
          <div className="note-toolbar-dock" role="toolbar" aria-label="Formatting Toolbar">
            <div className="note-toolbar-pill" onScroll={() => openMenu && setOpenMenu(null)}>
              <button
                type="button"
                className={`note-tb-dd-btn is-font ${openMenu?.kind === 'font' ? 'is-open' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => toggleToolbarMenu('font', e)}
                title="Font Family"
                aria-expanded={openMenu?.kind === 'font'}
              >
                <span className="note-tb-dd-lbl">{STUDIO_FONTS[activeFontKey]?.label || 'Inter'}</span>
                <span className="note-tb-chev" aria-hidden="true">
                  {NOTE_SVG.chevronDown}
                </span>
              </button>

              <button
                type="button"
                className={`note-tb-dd-btn is-style ${openMenu?.kind === 'style' ? 'is-open' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => toggleToolbarMenu('style', e)}
                title="Heading Style"
                aria-expanded={openMenu?.kind === 'style'}
              >
                <span className="note-tb-dd-lbl">
                  {currentHeadingVal === 'h1' ? 'H1' : currentHeadingVal === 'h2' ? 'H2' : currentHeadingVal === 'h3' ? 'H3' : 'Body'}
                </span>
                <span className="note-tb-chev" aria-hidden="true">
                  {NOTE_SVG.chevronDown}
                </span>
              </button>

              <button
                type="button"
                className={`note-tb-dd-btn is-size ${openMenu?.kind === 'size' ? 'is-open' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => toggleToolbarMenu('size', e)}
                title="Font Size"
                aria-expanded={openMenu?.kind === 'size'}
              >
                <span className="note-tb-dd-lbl">{String(currentFontSize).replace('px', '')}</span>
                <span className="note-tb-chev" aria-hidden="true">
                  {NOTE_SVG.chevronDown}
                </span>
              </button>

              <span className="note-tb-sep" />

              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('bold') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleBold().run()}
                title="Bold (Ctrl+B)"
              >
                {NOTE_SVG.bold}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('italic') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                title="Italic (Ctrl+I)"
              >
                {NOTE_SVG.italic}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('strike') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleStrike().run()}
                title="Strikethrough"
              >
                {NOTE_SVG.strike}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('underline') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
                title="Underline (Ctrl+U)"
              >
                {NOTE_SVG.underline}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('link') ? 'is-active' : ''}`}
                onClick={promptInsertLink}
                title="Insert Link"
              >
                {NOTE_SVG.link}
              </button>

              <span className="note-tb-sep" />

              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('bulletList') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                title="Bullet List"
              >
                {NOTE_SVG.bulletList}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('orderedList') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                title="Numbered List"
              >
                {NOTE_SVG.orderedList}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('taskList') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleTaskList().run()}
                title="Checklist"
              >
                {NOTE_SVG.taskList}
              </button>

              <span className="note-tb-sep" />

              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('blockquote') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                title="Quote"
              >
                {NOTE_SVG.quote}
              </button>
              <button
                type="button"
                className={`note-tb-btn ${editor?.isActive('codeBlock') ? 'is-active' : ''}`}
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                title="Code Block"
              >
                {NOTE_SVG.codeBlock}
              </button>
              <button
                type="button"
                className="note-tb-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Insert Image"
              >
                {NOTE_SVG.image}
              </button>
              <button
                type="button"
                className="note-tb-btn"
                onClick={promptInsertMath}
                title={t('noteInsertFormula')}
              >
                {NOTE_SVG.math}
              </button>

              <span className="note-tb-sep" />

              <button
                type="button"
                className="note-tb-btn"
                disabled={!editor?.can().undo()}
                onClick={() => editor?.chain().focus().undo().run()}
                title="Undo (Ctrl+Z)"
              >
                {NOTE_SVG.undo}
              </button>
              <button
                type="button"
                className="note-tb-btn"
                disabled={!editor?.can().redo()}
                onClick={() => editor?.chain().focus().redo().run()}
                title="Redo (Ctrl+Y)"
              >
                {NOTE_SVG.redo}
              </button>

              <span className="note-tb-sep" />

              <button
                type="button"
                className={`note-tb-btn note-tb-focus ${focusMode ? 'is-active' : ''}`}
                onClick={() => {
                  setRailTip(null);
                  setFocusMode((v) => !v);
                }}
                title={t('noteFocusView')}
              >
                {NOTE_SVG.focus}
                <span>{t('noteFocusView')}</span>
              </button>
            </div>
          </div>

          <main ref={stageEditRef} className="note-stage-edit" aria-label="A4 Document Pages">
          {editor ? (
            <BubbleMenu editor={editor} tippyOptions={{ duration: 120 }} className="note-bubble-menu">
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('highlight') ? 'is-active' : ''}`}
                onClick={() => editor.chain().focus().toggleHighlight({ color: '#FEF08A' }).run()}
                title="Highlight"
              >
                {NOTE_SVG.highlight}
              </button>
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('bold') ? 'is-active' : ''}`}
                onClick={() => editor.chain().focus().toggleBold().run()}
                title="Bold"
              >
                {NOTE_SVG.bold}
              </button>
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('italic') ? 'is-active' : ''}`}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                title="Italic"
              >
                {NOTE_SVG.italic}
              </button>
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('underline') ? 'is-active' : ''}`}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                title="Underline"
              >
                {NOTE_SVG.underline}
              </button>
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('strike') ? 'is-active' : ''}`}
                onClick={() => editor.chain().focus().toggleStrike().run()}
                title="Strikethrough"
              >
                {NOTE_SVG.strike}
              </button>
              <button
                type="button"
                className={`note-bm-btn ${editor.isActive('link') ? 'is-active' : ''}`}
                onClick={promptInsertLink}
                title="Link"
              >
                {NOTE_SVG.link}
              </button>
            </BubbleMenu>
          ) : null}

          <div className="note-a4-stack">
            {pages.map((pg, idx) => {
              const isActive = idx === activePageIdx;
              const isOver = Boolean(overflowMap[pg.id]);
              return (
                <div key={pg.id} className={`note-a4-unit ${isActive ? 'is-active' : ''}`}>
                  <div className="note-a4-chipbar">
                    <span className="note-a4-chip">
                      Page {idx + 1}/{pages.length}
                    </span>
                    {isOver ? (
                      <button type="button" className="note-a4-over-pill" onClick={() => addA4Page(idx)}>
                        + Split to new A4 page
                      </button>
                    ) : null}
                  </div>
                  <div
                    ref={isActive ? activeSheetRef : undefined}
                    className={`note-a4-sheet ${isActive ? 'is-active-sheet' : 'is-preview-sheet'} ${
                      isActive && marginHover ? 'is-margin-hover' : ''
                    }`}
                    onMouseMove={(e) => handleSheetMouseMove(e, isActive)}
                    onMouseLeave={handleSheetMouseLeave}
                    onMouseDown={(e) => handleSheetMouseDown(e, isActive)}
                    onClick={() => {
                      if (!isActive) switchToPage(idx);
                    }}
                  >
                    {isActive ? (
                      <EditorContent editor={editor} className="note-editor-mount" />
                    ) : (
                      <div
                        className="dk-note-prosemirror is-static-preview"
                        dangerouslySetInnerHTML={{ __html: pageHtmlList[idx] || '<p></p>' }}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            <button type="button" className="note-a4-append-btn" onClick={() => addA4Page(pages.length - 1)}>
              {t('noteAddPage')}
            </button>
          </div>
        </main>
        </div>

        <div
          className={`note-pane-resizer is-right ${focusMode ? 'is-hidden' : ''}`}
          onMouseDown={(e) => startPaneResize('right', e)}
          onDoubleClick={() => setCustomRightW(null)}
          title="Drag to resize Vertical Toolbar (Double-click to reset)"
        />

        {/* RIGHT VERTICAL TOOLBAR (Seamless floating column + drag-to-resize) */}
        <aside
          ref={rightPaneRef}
          className={`note-right-pane ${focusMode ? 'is-collapsed' : 'is-open'} ${isManualIconRail ? 'is-icon-rail' : ''}`}
          style={customRightW !== null && !focusMode ? { width: `${customRightW}px` } : undefined}
          aria-label="Vertical Toolbar"
          onMouseLeave={hideRailTip}
        >
          <div className="note-ins-head">
            <div className="note-seg-tabs is-inspector" role="tablist">
              <button
                type="button"
                role="tab"
                className={`note-seg-tab ${rightTab === 'insert' ? 'is-active' : ''}`}
                onClick={() => setRightTab('insert')}
                onMouseEnter={(e) => showRailTip(t('noteInsertTab'), e)}
                onMouseLeave={hideRailTip}
              >
                <span className="note-seg-ico">{NOTE_SVG.plusCircle}</span>
                <span className="note-seg-lbl">{t('noteInsertTab')}</span>
              </button>
              <button
                type="button"
                role="tab"
                className={`note-seg-tab ${rightTab === 'format' ? 'is-active' : ''}`}
                onClick={() => setRightTab('format')}
                onMouseEnter={(e) => showRailTip(t('noteFormatTab'), e)}
                onMouseLeave={hideRailTip}
              >
                <span className="note-seg-ico">{NOTE_SVG.sliders}</span>
                <span className="note-seg-lbl">{t('noteFormatTab')}</span>
              </button>
            </div>
          </div>

          <div className="note-right-scroll" onScroll={hideRailTip}>
            {rightTab === 'insert' ? (
              <div className="note-ins-body">
                <div className="note-ins-label">BLOCKS</div>
                <div className="note-ins-list">
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().setParagraph().run()}
                    onMouseEnter={(e) => showRailTip('Text Paragraph', e)}
                    onMouseLeave={hideRailTip}
                    title="Text Paragraph"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.textPara}</span>
                    <span className="note-ins-lbl">Text Paragraph</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().setHeading({ level: 1 }).run()}
                    onMouseEnter={(e) => showRailTip('Heading 1', e)}
                    onMouseLeave={hideRailTip}
                    title="Heading 1"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.h1}</span>
                    <span className="note-ins-lbl">Heading 1</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().setHeading({ level: 2 }).run()}
                    onMouseEnter={(e) => showRailTip('Heading 2', e)}
                    onMouseLeave={hideRailTip}
                    title="Heading 2"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.h2}</span>
                    <span className="note-ins-lbl">Heading 2</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().insertToggleBlock('Click to reveal answer').run()}
                    onMouseEnter={(e) => showRailTip('Toggle / Answer', e)}
                    onMouseLeave={hideRailTip}
                    title="Toggle / Answer"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.toggleChevron}</span>
                    <span className="note-ins-lbl">Toggle / Answer</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().toggleTaskList().run()}
                    onMouseEnter={(e) => showRailTip('Checklist', e)}
                    onMouseLeave={hideRailTip}
                    title="Checklist"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.taskList}</span>
                    <span className="note-ins-lbl">Checklist</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                    onMouseEnter={(e) => showRailTip('Quote', e)}
                    onMouseLeave={hideRailTip}
                    title="Quote"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.quote}</span>
                    <span className="note-ins-lbl">Quote</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                    onMouseEnter={(e) => showRailTip('Code Block', e)}
                    onMouseLeave={hideRailTip}
                    title="Code Block"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.codeBlock}</span>
                    <span className="note-ins-lbl">Code Block</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={() => fileInputRef.current?.click()}
                    onMouseEnter={(e) => showRailTip('Insert Image (Ctrl+V)', e)}
                    onMouseLeave={hideRailTip}
                    title="Insert Image (Ctrl+V)"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.image}</span>
                    <span className="note-ins-lbl">Image (or Ctrl+V)</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item"
                    onClick={promptInsertMath}
                    onMouseEnter={(e) => showRailTip(t('noteInsertFormula'), e)}
                    onMouseLeave={hideRailTip}
                    title={t('noteInsertFormula')}
                  >
                    <span className="note-ins-ico">{NOTE_SVG.math}</span>
                    <span className="note-ins-lbl">{t('noteInsertFormula')}</span>
                  </button>
                  <button
                    type="button"
                    className="note-ins-item note-table-compact-btn"
                    onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                    onMouseEnter={(e) => showRailTip('Insert Table (3x3)', e)}
                    onMouseLeave={hideRailTip}
                    title="Insert Table (3x3)"
                  >
                    <span className="note-ins-ico">{NOTE_SVG.table}</span>
                    <span className="note-ins-lbl">Insert Table</span>
                  </button>
                </div>

                <div className="note-ins-label">CALLOUT BOX</div>
                <div className="note-callout-grid">
                  <button
                    type="button"
                    className="note-callout-chip is-info"
                    onClick={() => editor?.chain().focus().setCallout('info').run()}
                    onMouseEnter={(e) => showRailTip('Callout: Note', e)}
                    onMouseLeave={hideRailTip}
                    title="Callout: Note"
                  >
                    <span className="note-callout-dot" />
                    <span className="note-ins-lbl">Note</span>
                  </button>
                  <button
                    type="button"
                    className="note-callout-chip is-tip"
                    onClick={() => editor?.chain().focus().setCallout('tip').run()}
                    onMouseEnter={(e) => showRailTip('Callout: IELTS Tip', e)}
                    onMouseLeave={hideRailTip}
                    title="Callout: IELTS Tip"
                  >
                    <span className="note-callout-dot" />
                    <span className="note-ins-lbl">IELTS Tip</span>
                  </button>
                  <button
                    type="button"
                    className="note-callout-chip is-vocab"
                    onClick={() => editor?.chain().focus().setCallout('vocab').run()}
                    onMouseEnter={(e) => showRailTip('Callout: Vocab', e)}
                    onMouseLeave={hideRailTip}
                    title="Callout: Vocab"
                  >
                    <span className="note-callout-dot" />
                    <span className="note-ins-lbl">Vocab</span>
                  </button>
                  <button
                    type="button"
                    className="note-callout-chip is-warning"
                    onClick={() => editor?.chain().focus().setCallout('warning').run()}
                    onMouseEnter={(e) => showRailTip('Callout: Alert', e)}
                    onMouseLeave={hideRailTip}
                    title="Callout: Alert"
                  >
                    <span className="note-callout-dot" />
                    <span className="note-ins-lbl">Alert</span>
                  </button>
                </div>

                <div className="note-ins-label">INSERT LINE</div>
                <div className="note-line-grid">
                  <button
                    type="button"
                    className="note-line-card"
                    onClick={() => editor?.chain().focus().setStyledDivider('dotted').run()}
                    onMouseEnter={(e) => showRailTip('Dotted Line', e)}
                    onMouseLeave={hideRailTip}
                    title="Dotted Line"
                  >
                    <span className="note-line-sample is-dotted" />
                  </button>
                  <button
                    type="button"
                    className="note-line-card"
                    onClick={() => editor?.chain().focus().setStyledDivider('dashed').run()}
                    onMouseEnter={(e) => showRailTip('Dashed Line', e)}
                    onMouseLeave={hideRailTip}
                    title="Dashed Line"
                  >
                    <span className="note-line-sample is-dashed" />
                  </button>
                  <button
                    type="button"
                    className="note-line-card"
                    onClick={() => editor?.chain().focus().setStyledDivider('solid').run()}
                    onMouseEnter={(e) => showRailTip('Solid Line', e)}
                    onMouseLeave={hideRailTip}
                    title="Solid Line"
                  >
                    <span className="note-line-sample is-solid" />
                  </button>
                  <button
                    type="button"
                    className="note-line-card"
                    onClick={() => editor?.chain().focus().setStyledDivider('thick').run()}
                    onMouseEnter={(e) => showRailTip('Thick Line', e)}
                    onMouseLeave={hideRailTip}
                    title="Thick Line"
                  >
                    <span className="note-line-sample is-thick" />
                  </button>
                </div>

                <div className="note-ins-label">
                  INSERT TABLE {hoverTableCell.r > 0 ? `(${hoverTableCell.r} x ${hoverTableCell.c})` : ''}
                </div>
                <div className="note-table-grid" onMouseLeave={() => setHoverTableCell({ r: 0, c: 0 })}>
                  {Array.from({ length: 6 }, (_, rIdx) =>
                    Array.from({ length: 6 }, (__, cIdx) => {
                      const r = rIdx + 1;
                      const c = cIdx + 1;
                      const isLit = r <= hoverTableCell.r && c <= hoverTableCell.c;
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          className={`note-table-cell-pick ${isLit ? 'is-lit' : ''}`}
                          onMouseEnter={() => setHoverTableCell({ r, c })}
                          onClick={() => editor?.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run()}
                          aria-label={`Insert ${r} by ${c} table`}
                        />
                      );
                    })
                  )}
                </div>

                {isInTable ? (
                  <div className="note-table-ops">
                    <button type="button" className="note-op-btn" onClick={() => editor?.chain().focus().addRowAfter().run()}>
                      + Row
                    </button>
                    <button type="button" className="note-op-btn" onClick={() => editor?.chain().focus().addColumnAfter().run()}>
                      + Col
                    </button>
                    <button type="button" className="note-op-btn is-danger" onClick={() => editor?.chain().focus().deleteTable().run()}>
                      Del Table
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="note-fmt-body">
                <div className="note-fmt-pill-row">
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive('bold') ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                    onMouseEnter={(e) => showRailTip('Bold', e)}
                    onMouseLeave={hideRailTip}
                    title="Bold"
                  >
                    {NOTE_SVG.bold}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive('italic') ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                    onMouseEnter={(e) => showRailTip('Italic', e)}
                    onMouseLeave={hideRailTip}
                    title="Italic"
                  >
                    {NOTE_SVG.italic}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive('underline') ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().toggleUnderline().run()}
                    onMouseEnter={(e) => showRailTip('Underline', e)}
                    onMouseLeave={hideRailTip}
                    title="Underline"
                  >
                    {NOTE_SVG.underline}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive('strike') ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().toggleStrike().run()}
                    onMouseEnter={(e) => showRailTip('Strikethrough', e)}
                    onMouseLeave={hideRailTip}
                    title="Strikethrough"
                  >
                    {NOTE_SVG.strike}
                  </button>
                </div>

                <div className="note-fmt-pill-row">
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive({ textAlign: 'left' }) ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                    onMouseEnter={(e) => showRailTip('Align Left', e)}
                    onMouseLeave={hideRailTip}
                    title="Align Left"
                  >
                    {NOTE_SVG.alignLeft}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive({ textAlign: 'center' }) ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                    onMouseEnter={(e) => showRailTip('Align Center', e)}
                    onMouseLeave={hideRailTip}
                    title="Align Center"
                  >
                    {NOTE_SVG.alignCenter}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive({ textAlign: 'right' }) ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                    onMouseEnter={(e) => showRailTip('Align Right', e)}
                    onMouseLeave={hideRailTip}
                    title="Align Right"
                  >
                    {NOTE_SVG.alignRight}
                  </button>
                  <button
                    type="button"
                    className={`note-fmt-pill ${editor?.isActive({ textAlign: 'justify' }) ? 'is-active' : ''}`}
                    onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
                    onMouseEnter={(e) => showRailTip('Justify', e)}
                    onMouseLeave={hideRailTip}
                    title="Justify"
                  >
                    {NOTE_SVG.alignJustify}
                  </button>
                </div>

                <div className="note-color-box">
                  <div className="note-color-row">
                    {COLOR_ROW_TEXT.map((sw) => (
                      <button
                        key={`t-${sw.label}`}
                        type="button"
                        className="note-swatch-a"
                        style={{ color: sw.value || 'var(--ink-primary)' }}
                        title={`Text: ${sw.label}`}
                        onMouseEnter={(e) => showRailTip(`Text: ${sw.label}`, e)}
                        onMouseLeave={hideRailTip}
                        onClick={() =>
                          sw.value
                            ? editor?.chain().focus().setColor(sw.value).run()
                            : editor?.chain().focus().unsetColor().run()
                        }
                      >
                        A
                      </button>
                    ))}
                  </div>
                  <div className="note-color-row">
                    {COLOR_ROW_PASTEL_BG.map((sw) => (
                      <button
                        key={`p-${sw.label}`}
                        type="button"
                        className="note-swatch-a is-tint"
                        style={{ background: sw.value || 'transparent', color: '#1E293B' }}
                        title={`Highlight: ${sw.label}`}
                        onMouseEnter={(e) => showRailTip(`Highlight: ${sw.label}`, e)}
                        onMouseLeave={hideRailTip}
                        onClick={() =>
                          sw.value
                            ? editor?.chain().focus().setHighlight({ color: sw.value }).run()
                            : editor?.chain().focus().unsetHighlight().run()
                        }
                      >
                        A
                      </button>
                    ))}
                  </div>
                  <div className="note-color-row">
                    {COLOR_ROW_STRONG_BG.map((sw) => (
                      <button
                        key={`s-${sw.label}`}
                        type="button"
                        className="note-swatch-a is-solid"
                        style={{ background: sw.value, color: '#FFFFFF' }}
                        title={`Badge: ${sw.label}`}
                        onMouseEnter={(e) => showRailTip(`Badge: ${sw.label}`, e)}
                        onMouseLeave={hideRailTip}
                        onClick={() => editor?.chain().focus().setHighlight({ color: sw.value }).setColor('#FFFFFF').run()}
                      >
                        A
                      </button>
                    ))}
                  </div>
                </div>

                <div className="note-fmt-kv-row">
                  <span>Font Size</span>
                  <div className="note-stepper">
                    <button type="button" onClick={() => stepFontSize(-1)}>
                      -
                    </button>
                    <span>{currentFontSize}</span>
                    <button type="button" onClick={() => stepFontSize(1)}>
                      +
                    </button>
                  </div>
                </div>

                <div className="note-fmt-kv-row">
                  <span>Spacing</span>
                  <div className="note-seg-mini">
                    {['compact', 'normal', 'relaxed'].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className={lineSpacing === sp ? 'is-active' : ''}
                        onClick={() => setLineSpacing(sp)}
                      >
                        {sp === 'compact' ? '1.2' : sp === 'normal' ? '1.5' : '1.8'}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="note-clear-fmt-btn"
                  onClick={() => editor?.chain().focus().unsetAllMarks().run()}
                  onMouseEnter={(e) => showRailTip(t('noteClearFmt'), e)}
                  onMouseLeave={hideRailTip}
                  title={t('noteClearFmt')}
                >
                  {NOTE_SVG.clear}
                  <span className="note-ins-lbl">{t('noteClearFmt')}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Custom Unclipped Toolbar Dropdown Popover (Immune to browser resize select glitches) */}
      {openMenu ? (
        <div
          className="note-tb-popover"
          style={{ top: `${openMenu.top}px`, left: `${openMenu.left}px`, minWidth: `${openMenu.minWidth}px` }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {openMenu.kind === 'font'
            ? Object.values(STUDIO_FONTS).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`note-tb-pop-item ${activeFontKey === f.key ? 'is-active' : ''}`}
                  style={{ fontFamily: f.css }}
                  onClick={() => {
                    handleFontChange(f.key);
                    setOpenMenu(null);
                  }}
                >
                  <span>{f.label}</span>
                  {activeFontKey === f.key ? <span className="note-tb-pop-chk">✓</span> : null}
                </button>
              ))
            : openMenu.kind === 'style'
              ? [
                  { val: 'p', label: 'Body Text' },
                  { val: 'h1', label: 'Heading 1' },
                  { val: 'h2', label: 'Heading 2' },
                  { val: 'h3', label: 'Heading 3' }
                ].map((st) => (
                  <button
                    key={st.val}
                    type="button"
                    className={`note-tb-pop-item is-${st.val} ${currentHeadingVal === st.val ? 'is-active' : ''}`}
                    onClick={() => {
                      applyHeadingChange(st.val);
                      setOpenMenu(null);
                    }}
                  >
                    <span>{st.label}</span>
                    {currentHeadingVal === st.val ? <span className="note-tb-pop-chk">✓</span> : null}
                  </button>
                ))
              : FONT_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className={`note-tb-pop-item is-mono ${currentFontSize === sz ? 'is-active' : ''}`}
                    onClick={() => {
                      editor?.chain().focus().setFontSize(sz).run();
                      setOpenMenu(null);
                    }}
                  >
                    <span>{sz.replace('px', ' px')}</span>
                    {currentFontSize === sz ? <span className="note-tb-pop-chk">✓</span> : null}
                  </button>
                ))}
        </div>
      ) : null}

      {/* Unclipped Floating Hover Label when Vertical Toolbar is in Icon Rail Mode (<=920px or resized narrow) */}
      {railTip ? (
        <div
          className="note-rail-tooltip"
          style={{ top: `${railTip.top}px`, right: `${railTip.right}px` }}
          role="tooltip"
        >
          {railTip.text}
        </div>
      ) : null}

      {/* PRESENT MODE STAGE */}
      <div className="note-present-stage" id="note-present-stage" ref={presentStageRef}>
        <div className="note-present-scroll" id="note-present-scroll" ref={presentScrollRef}>
          <div
            className="note-present-pages-wrap"
            id="note-present-pages-wrap"
            ref={presentPagesWrapRef}
            style={{ width: `${presentWrapW}px`, height: `${presentWrapH}px` }}
          >
            <div
              className="note-present-a4-frame"
              ref={presentSheetRef}
              style={{
                width: `${A4_BASE_W}px`,
                minHeight: `${A4_BASE_H}px`,
                transform: `scale(${presentScale})`
              }}
            >
              <div
                className="dk-note-prosemirror is-present-render"
                dangerouslySetInnerHTML={{ __html: pageHtmlList[activePageIdx] || '<p></p>' }}
              />
            </div>
          </div>
        </div>

        <div className={`pdf-grid-overlay ${gridViewOpen ? 'is-open' : ''}`} id="note-grid-overlay">
          <div className="pdf-grid-6" id="note-grid-6">
            {pageSummaries.map((pg, idx) => (
              <button
                key={`g-${pg.id}`}
                type="button"
                className={`pdf-thumb-card ${idx === activePageIdx ? 'is-current' : ''}`}
                onClick={() => {
                  setGridViewOpen(false);
                  switchToPage(idx);
                }}
              >
                <div className="pdf-thumb-slot note-grid-thumb-slot">
                  <div className="note-grid-thumb-mini">{pg.preview}</div>
                </div>
                <div className="pdf-thumb-num">
                  {t('notePageLabel')} {String(idx + 1).padStart(2, '0')}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PRESENT MODE FOOTER SLOT */}
      <div className="note-present-footer-slot" ref={presentFooterSlotRef} />
    </div>
  );
}
