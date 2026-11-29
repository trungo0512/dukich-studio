// Word Notes metadata & lazy document loader
// Uses live local API (/@api/notes/list) on dev server so auto-saving a note never triggers Vite HMR reload
const noteMetaModules = import.meta.glob('../../decks/notes/*/meta.json', { eager: true });
const noteDocLoaders = import.meta.glob('../../decks/notes/*/note.json');

export function formatNoteDate(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^\d{2}\/\d{2}\/\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return '';
  const d = new Date(t);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function parseNoteDateSortVal(val) {
  const formatted = formatNoteDate(val);
  const m = formatted.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (m) return Number(`20${m[3]}${m[2]}${m[1]}`);
  return 0;
}

export function createEmptyNotePage(id = 'p-1', heading = '') {
  const content = heading
    ? [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: heading }] },
        { type: 'paragraph' }
      ]
    : [{ type: 'paragraph' }];
  return {
    id,
    content: {
      type: 'doc',
      content
    }
  };
}

export function createEmptyNoteDoc(title = '') {
  return {
    version: 1,
    pageStyle: 'a4',
    pages: [createEmptyNotePage('p-1', title)]
  };
}

function buildStaticNotes() {
  const list = [];
  for (const [p, mod] of Object.entries(noteMetaModules)) {
    const match = p.match(/decks\/notes\/([^/]+)\/meta\.json$/);
    if (!match) continue;
    const slug = match[1];
    const data = mod.default || mod || {};
    list.push({
      slug,
      title: data.title || slug.replace(/-/g, ' '),
      subtitle: data.subtitle || '',
      pageCount: Number(data.pageCount) || 1,
      createdAt: formatNoteDate(data.createdAt),
      updatedAt: formatNoteDate(data.updatedAt || data.createdAt)
    });
  }
  list.sort((a, b) => {
    const ta = parseNoteDateSortVal(a.updatedAt || a.createdAt);
    const tb = parseNoteDateSortVal(b.updatedAt || b.createdAt);
    if (tb !== ta) return tb - ta;
    return a.slug.localeCompare(b.slug, undefined, { numeric: true });
  });
  return list;
}

let cachedNotes = buildStaticNotes();

export function getAllNotes() {
  return cachedNotes;
}

export async function fetchAllNotes() {
  try {
    const resp = await fetch('/@api/notes/list', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.ok && Array.isArray(data.notes)) {
        cachedNotes = data.notes.map((n) => ({
          ...n,
          pageCount: Number(n.pageCount) || 1,
          createdAt: formatNoteDate(n.createdAt),
          updatedAt: formatNoteDate(n.updatedAt || n.createdAt)
        }));
        return cachedNotes;
      }
    }
  } catch {
    // Fallback to static build list
  }
  return cachedNotes;
}

export function getNoteBySlug(slug) {
  return cachedNotes.find((n) => n.slug === slug) || null;
}

export async function loadNoteDoc(slug) {
  try {
    const resp = await fetch(`/@api/notes/read?slug=${encodeURIComponent(slug)}`, {
      cache: 'no-store'
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.ok) {
        const meta = data.meta || getNoteBySlug(slug) || { slug, title: slug };
        const rawDoc = data.doc;
        const doc =
          rawDoc && Array.isArray(rawDoc.pages) && rawDoc.pages.length > 0
            ? rawDoc
            : createEmptyNoteDoc(meta.title || slug);
        return { meta, doc };
      }
    }
  } catch {
    // Fallback for static production preview
  }

  const key = `../../decks/notes/${slug}/note.json`;
  const loader = noteDocLoaders[key];
  const meta = getNoteBySlug(slug) || { slug, title: slug };
  if (loader) {
    try {
      const mod = await loader();
      const rawDoc = mod.default || mod;
      const doc =
        rawDoc && Array.isArray(rawDoc.pages) && rawDoc.pages.length > 0
          ? rawDoc
          : createEmptyNoteDoc(meta.title || slug);
      return { meta, doc };
    } catch {
      // Fall through to empty doc
    }
  }
  return { meta, doc: createEmptyNoteDoc(meta.title || slug) };
}
