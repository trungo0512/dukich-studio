import { sanitizeNoDashes, stripApolloActionBlocks, stripThinkingBlocks } from './apolloSanitizer.js';
import { parseDisplayDateToIso } from './classes.js';

const ALLOWED_SLIDE_TYPES = new Set([
  'cover',
  'toc',
  'editorial',
  'split',
  'grid',
  'compare',
  'steps',
  'stats',
  'quote',
  'closing'
]);

const ALLOWED_GRID_ICONS = new Set([
  'book',
  'pen',
  'eye',
  'mic',
  'sprout',
  'layers',
  'clock',
  'target',
  'spark',
  'bulb'
]);

const ALLOWED_CALLOUT_TONES = new Set(['info', 'tip', 'vocab', 'warning']);
const ALLOWED_DIVIDER_VARIANTS = new Set(['solid', 'dashed', 'dotted', 'thick']);
const ALLOWED_TEXT_MARKS = new Set(['bold', 'italic', 'underline', 'strike', 'highlight']);

function cleanStr(val, maxLen = 600) {
  if (typeof val !== 'string' && typeof val !== 'number') return '';
  return sanitizeNoDashes(String(val)).trim().slice(0, maxLen);
}

function cleanStrList(arr, maxItems = 12, maxLen = 400) {
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, maxItems)
    .map((x) => cleanStr(x, maxLen))
    .filter(Boolean);
}

function sanitizeTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  const out = [];
  for (const tag of rawTags.slice(0, 8)) {
    if (typeof tag === 'string') {
      const label = cleanStr(tag, 60);
      if (label) out.push(label);
    } else if (tag && typeof tag === 'object') {
      const label = cleanStr(tag.label, 60);
      if (label) out.push({ label, accent: Boolean(tag.accent) });
    }
  }
  return out;
}

// Validate a single slide object against official DECK_GUIDE.md schemas only
export function validateSlideObject(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const type = cleanStr(raw.type, 24).toLowerCase();
  if (!ALLOWED_SLIDE_TYPES.has(type)) return null;

  const slide = { type };
  const chapter = cleanStr(raw.chapter, 80);
  const kicker = cleanStr(raw.kicker, 100);
  const title = cleanStr(raw.title, 220);
  const subtitle = cleanStr(raw.subtitle, 320);
  const footnote = cleanStr(raw.footnote, 260);

  if (chapter) slide.chapter = chapter;
  if (kicker) slide.kicker = kicker;
  if (title) slide.title = title;
  if (subtitle) slide.subtitle = subtitle;
  if (footnote) slide.footnote = footnote;

  if (type === 'cover') {
    if (!slide.title) slide.title = 'Untitled *Lesson*';
    if (Array.isArray(raw.meta)) {
      slide.meta = raw.meta
        .slice(0, 4)
        .filter((m) => m && typeof m === 'object')
        .map((m) => ({
          label: cleanStr(m.label, 40) || 'INFO',
          value: cleanStr(m.value, 120)
        }))
        .filter((m) => m.value);
    }
    return slide;
  }

  if (type === 'toc') {
    if (!slide.title) slide.title = 'Lesson *Overview*';
    if (Array.isArray(raw.items)) {
      const items = raw.items
        .slice(0, 12)
        .filter((it) => it && typeof it === 'object')
        .map((it, idx) => ({
          target: Number.isFinite(Number(it.target)) ? Math.max(1, Math.min(99, Number(it.target))) : idx + 3,
          number: cleanStr(it.number, 8) || String(idx + 1).padStart(2, '0'),
          title: cleanStr(it.title, 120),
          chapter: cleanStr(it.chapter, 80)
        }))
        .filter((it) => it.title);
      if (items.length > 0) slide.items = items;
    }
    return slide;
  }

  if (type === 'editorial') {
    const chNum = cleanStr(raw.chapterNum, 12);
    if (chNum) slide.chapterNum = chNum;
    if (ALLOWED_GRID_ICONS.has(raw.watermarkIcon)) slide.watermarkIcon = raw.watermarkIcon;
    slide.body = cleanStrList(raw.body, 8, 500);
    if (slide.body.length === 0 && raw.note) {
      slide.body = [cleanStr(raw.note, 500)];
    }
    const noteLabel = cleanStr(raw.noteLabel, 60);
    const note = cleanStr(raw.note, 450);
    if (noteLabel) slide.noteLabel = noteLabel;
    if (note) slide.note = note;
    if (Array.isArray(raw.steps) && raw.steps.length > 0) {
      slide.steps = cleanStrList(raw.steps, 8, 40);
    }
    const tags = sanitizeTags(raw.tags);
    if (tags.length > 0) slide.tags = tags;
    return slide;
  }

  if (type === 'split') {
    const chNum = cleanStr(raw.chapterNum, 12);
    if (chNum) slide.chapterNum = chNum;
    slide.body = cleanStrList(raw.body, 8, 500);
    slide.image = cleanStr(raw.image, 120);
    slide.imageTitle = cleanStr(raw.imageTitle, 80) || 'Preview';
    slide.imageFit = raw.imageFit === 'contain' ? 'contain' : 'cover';
    slide.reverse = Boolean(raw.reverse);
    const caption = cleanStr(raw.caption, 200);
    if (caption) slide.caption = caption;
    const tags = sanitizeTags(raw.tags);
    if (tags.length > 0) slide.tags = tags;
    return slide;
  }

  if (type === 'grid') {
    slide.columns = Number(raw.columns) === 3 ? 3 : 2;
    const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 6) : [];
    slide.items = rawItems
      .filter((it) => it && typeof it === 'object')
      .map((it, idx) => {
        const out = {
          title: cleanStr(it.title, 120) || `Card ${idx + 1}`,
          body: cleanStr(it.body, 400)
        };
        if (it.number) out.number = cleanStr(it.number, 8);
        if (ALLOWED_GRID_ICONS.has(it.icon)) out.icon = it.icon;
        if (it.ipa) out.ipa = cleanStr(it.ipa, 60);
        return out;
      });
    if (slide.items.length === 0) {
      slide.items = [
        { icon: 'bulb', title: 'Point 01', body: 'Key concept summary.' },
        { icon: 'target', title: 'Point 02', body: 'Practical example.' }
      ];
    }
    return slide;
  }

  if (type === 'compare') {
    slide.leftBadge = cleanStr(raw.leftBadge, 40) || 'AVOID';
    slide.leftTitle = cleanStr(raw.leftTitle, 100) || 'Common Mistake';
    slide.leftItems = cleanStrList(raw.leftItems, 8, 280);
    slide.rightBadge = cleanStr(raw.rightBadge, 40) || 'BETTER';
    slide.rightTitle = cleanStr(raw.rightTitle, 100) || 'Recommended';
    slide.rightItems = cleanStrList(raw.rightItems, 8, 280);
    return slide;
  }

  if (type === 'steps') {
    const rawSteps = Array.isArray(raw.steps) ? raw.steps.slice(0, 6) : [];
    slide.steps = rawSteps
      .filter((st) => st && typeof st === 'object')
      .map((st, idx) => ({
        title: cleanStr(st.title, 100) || `Step ${idx + 1}`,
        body: cleanStr(st.body, 320)
      }));
    if (slide.steps.length === 0) {
      slide.steps = [{ title: 'Step 1', body: 'Identify the main idea.' }];
    }
    return slide;
  }

  if (type === 'stats') {
    const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 4) : [];
    slide.items = rawItems
      .filter((st) => st && typeof st === 'object')
      .map((st) => ({
        value: cleanStr(st.value, 24) || '0',
        label: cleanStr(st.label, 80) || 'Metric',
        desc: cleanStr(st.desc, 200)
      }));
    if (slide.items.length === 0) {
      slide.items = [{ value: '7.5+', label: 'Target Band', desc: 'Consistent accuracy across tasks.' }];
    }
    return slide;
  }

  if (type === 'quote') {
    slide.quote = cleanStr(raw.quote, 420) || 'Clarity comes before speed.';
    slide.author = cleanStr(raw.author, 80) || 'IELTS Du Kich';
    const role = cleanStr(raw.role, 100);
    if (role) slide.role = role;
    return slide;
  }

  if (type === 'closing') {
    slide.summary = cleanStr(raw.summary, 320);
    slide.points = cleanStrList(raw.points, 6, 280);
    const cta = cleanStr(raw.cta, 80);
    const contact = cleanStr(raw.contact, 80);
    if (cta) slide.cta = cta;
    if (contact) slide.contact = contact;
    return slide;
  }

  return null;
}

function mergeInlineMarks(baseMarks = [], extraMarks = []) {
  const seen = new Set(baseMarks.map((m) => m.type));
  const merged = [...baseMarks];
  for (const m of extraMarks) {
    if (!seen.has(m.type)) {
      seen.add(m.type);
      merged.push(m);
    }
  }
  return merged;
}

function parseInlineMarkdownToTiptap(rawStr, inheritedMarks = []) {
  const input = sanitizeNoDashes(String(rawStr ?? '')).slice(0, 2000);
  if (!input) return [];

  const nodes = [];
  const tokenRe = /(==([^=\n]+)==|\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?[^*\s]|\S)\*)/g;
  let lastIdx = 0;
  let match;

  while ((match = tokenRe.exec(input)) !== null) {
    if (match.index > lastIdx) {
      const plain = input.slice(lastIdx, match.index);
      if (plain) {
        nodes.push(inheritedMarks.length > 0 ? { type: 'text', text: plain, marks: inheritedMarks } : { type: 'text', text: plain });
      }
    }

    let innerText = '';
    let mark = null;
    if (match[2] !== undefined) {
      innerText = match[2];
      mark = { type: 'highlight', attrs: { color: '#FEF08A' } };
    } else if (match[3] !== undefined) {
      innerText = match[3];
      mark = { type: 'bold' };
    } else if (match[4] !== undefined) {
      innerText = match[4];
      mark = { type: 'italic' };
    }

    if (innerText && mark) {
      const nextMarks = mergeInlineMarks(inheritedMarks, [mark]);
      nodes.push({ type: 'text', text: innerText, marks: nextMarks });
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < input.length) {
    const tail = input.slice(lastIdx);
    if (tail) {
      nodes.push(inheritedMarks.length > 0 ? { type: 'text', text: tail, marks: inheritedMarks } : { type: 'text', text: tail });
    }
  }

  return nodes;
}

function sanitizeInlineContent(nodes) {
  if (typeof nodes === 'string') {
    const text = cleanStr(nodes, 2000);
    return text ? parseInlineMarkdownToTiptap(text) : [];
  }
  if (!Array.isArray(nodes)) return [];
  const out = [];
  for (const node of nodes.slice(0, 60)) {
    if (typeof node === 'string') {
      const text = cleanStr(node, 1000);
      if (text) out.push(...parseInlineMarkdownToTiptap(text));
      continue;
    }
    if (!node || typeof node !== 'object') continue;
    if (node.type === 'text') {
      const text = sanitizeNoDashes(String(node.text ?? '')).slice(0, 2000);
      if (!text) continue;
      const cleanMarks = [];
      if (Array.isArray(node.marks)) {
        for (const m of node.marks.slice(0, 5)) {
          if (m && typeof m === 'object' && ALLOWED_TEXT_MARKS.has(m.type)) {
            if (m.type === 'highlight' && m.attrs && typeof m.attrs.color === 'string') {
              const col = cleanStr(m.attrs.color, 32);
              cleanMarks.push(col ? { type: 'highlight', attrs: { color: col } } : { type: 'highlight' });
            } else {
              cleanMarks.push({ type: m.type });
            }
          }
        }
      }
      if (cleanMarks.length === 0 && /(\*\*[^*\n]+\*\*|==[^=\n]+==|\*[^*\s][^*\n]*[^*\s]\*)/.test(text)) {
        out.push(...parseInlineMarkdownToTiptap(text));
      } else {
        out.push(cleanMarks.length > 0 ? { type: 'text', text, marks: cleanMarks } : { type: 'text', text });
      }
    } else if (node.type === 'mathInline') {
      const latex = cleanStr(node.attrs?.latex || node.latex || '', 240);
      if (latex) out.push({ type: 'mathInline', attrs: { latex } });
    } else if (node.type === 'hardBreak') {
      out.push({ type: 'hardBreak' });
    }
  }
  return out;
}

function makeParagraph(textOrInline) {
  const content = sanitizeInlineContent(textOrInline);
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function sanitizeListItems(rawItems, isTask = false) {
  if (!Array.isArray(rawItems)) return [];
  const out = [];
  for (const item of rawItems.slice(0, 30)) {
    if (typeof item === 'string') {
      const p = makeParagraph(item);
      out.push(isTask ? { type: 'taskItem', attrs: { checked: false }, content: [p] } : { type: 'listItem', content: [p] });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    if (item.type === 'listItem' || item.type === 'taskItem' || item.text || item.content) {
      let inner = [];
      if (Array.isArray(item.content)) {
        inner = validateNoteNodes(item.content, true).filter(
          (n) => n.type === 'paragraph' || n.type === 'bulletList' || n.type === 'orderedList' || n.type === 'taskList'
        );
      } else if (typeof item.text === 'string') {
        inner = [makeParagraph(item.text)];
      }
      if (inner.length === 0) inner = [makeParagraph('')];
      out.push(
        isTask
          ? { type: 'taskItem', attrs: { checked: Boolean(item.attrs?.checked || item.checked) }, content: inner }
          : { type: 'listItem', content: inner }
      );
    }
  }
  return out;
}

function sanitizeTableNode(raw) {
  const rowsRaw = Array.isArray(raw.content) ? raw.content.slice(0, 20) : Array.isArray(raw.rows) ? raw.rows.slice(0, 20) : [];
  if (rowsRaw.length === 0) return null;
  const rows = [];
  for (let rIdx = 0; rIdx < rowsRaw.length; rIdx += 1) {
    const r = rowsRaw[rIdx];
    const cellsRaw = Array.isArray(r) ? r : Array.isArray(r?.content) ? r.content : [];
    if (cellsRaw.length === 0) continue;
    const cells = cellsRaw.slice(0, 8).map((c) => {
      const cellType = c?.type === 'tableHeader' || (rIdx === 0 && Array.isArray(raw.rows)) ? 'tableHeader' : 'tableCell';
      if (typeof c === 'string') {
        return { type: cellType, content: [makeParagraph(c)] };
      }
      const blocks = Array.isArray(c?.content) ? validateNoteNodes(c.content, true).filter((b) => b.type === 'paragraph') : [];
      return { type: cellType, content: blocks.length > 0 ? blocks : [makeParagraph(c?.text || '')] };
    });
    rows.push({ type: 'tableRow', content: cells });
  }
  return rows.length > 0 ? { type: 'table', content: rows } : null;
}

function expandMultilineParagraph(rawStr) {
  const s = sanitizeNoDashes(String(rawStr ?? ''));
  if (!s.includes('\n') && !s.includes('\r')) {
    return [makeParagraph(s)];
  }
  const lines = s.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let bulletItems = [];
  const flushBullets = () => {
    if (bulletItems.length > 0) {
      out.push({ type: 'bulletList', content: bulletItems });
      bulletItems = [];
    }
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }
    const bulletMatch = /^[-*\u2022]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      bulletItems.push({ type: 'listItem', content: [makeParagraph(bulletMatch[1])] });
    } else {
      flushBullets();
      out.push(makeParagraph(trimmed));
    }
  }
  flushBullets();
  return out.length > 0 ? out : [makeParagraph('')];
}

// Validate Tiptap A4 Word Note block nodes against strict schema whitelist
export function validateNoteNodes(rawNodes, insideCallout = false) {
  if (typeof rawNodes === 'string') {
    return rawNodes
      .split(/\n{2,}/)
      .map((s) => cleanStr(s, 2000))
      .filter(Boolean)
      .flatMap((s) => expandMultilineParagraph(s));
  }
  if (!Array.isArray(rawNodes)) return [];

  const out = [];
  for (const node of rawNodes.slice(0, 40)) {
    if (typeof node === 'string') {
      out.push(...expandMultilineParagraph(node));
      continue;
    }
    if (!node || typeof node !== 'object') continue;
    const type = String(node.type || '').trim();

    if (type === 'paragraph') {
      const rawContent = node.content ?? node.text ?? [];
      if (typeof rawContent === 'string') {
        out.push(...expandMultilineParagraph(rawContent));
      } else {
        out.push(makeParagraph(rawContent));
      }
    } else if (type === 'heading') {
      const level = Math.max(1, Math.min(3, Number(node.attrs?.level || node.level || 2)));
      const content = sanitizeInlineContent(node.content ?? node.text ?? []);
      out.push(content.length > 0 ? { type: 'heading', attrs: { level }, content } : { type: 'heading', attrs: { level } });
    } else if (type === 'bulletList') {
      const items = sanitizeListItems(node.content ?? node.items, false);
      if (items.length > 0) out.push({ type: 'bulletList', content: items });
    } else if (type === 'orderedList') {
      const items = sanitizeListItems(node.content ?? node.items, false);
      if (items.length > 0) out.push({ type: 'orderedList', content: items });
    } else if (type === 'taskList') {
      const items = sanitizeListItems(node.content ?? node.items, true);
      if (items.length > 0) out.push({ type: 'taskList', content: items });
    } else if (type === 'blockquote') {
      const inner = validateNoteNodes(node.content ?? node.text ?? [], insideCallout).filter(
        (n) => n.type === 'paragraph' || n.type === 'bulletList' || n.type === 'orderedList'
      );
      if (inner.length > 0) out.push({ type: 'blockquote', content: inner });
    } else if (type === 'horizontalRule') {
      const variant = ALLOWED_DIVIDER_VARIANTS.has(node.attrs?.variant) ? node.attrs.variant : 'solid';
      out.push({ type: 'horizontalRule', attrs: { variant } });
    } else if (type === 'table') {
      const tbl = sanitizeTableNode(node);
      if (tbl) out.push(tbl);
    } else if (type === 'callout') {
      const tone = ALLOWED_CALLOUT_TONES.has(node.attrs?.tone || node.tone) ? node.attrs?.tone || node.tone : 'info';
      const inner = validateNoteNodes(node.content ?? node.text ?? [], true).filter(
        (n) => n.type !== 'callout' && n.type !== 'toggleBlock'
      );
      if (insideCallout) {
        out.push(...inner);
      } else {
        out.push({
          type: 'callout',
          attrs: { tone },
          content: inner.length > 0 ? inner : [makeParagraph('')]
        });
      }
    } else if (type === 'toggleBlock' && !insideCallout) {
      const summary = cleanStr(node.attrs?.summary || node.summary || 'Click to reveal answer', 180);
      const inner = validateNoteNodes(node.content ?? node.text ?? [], true);
      out.push({
        type: 'toggleBlock',
        attrs: { summary: summary || 'Click to reveal answer' },
        content: inner.length > 0 ? inner : [makeParagraph('')]
      });
    }
  }
  return out;
}

function normalizeDayToken(raw) {
  const s = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  if (!s) return '';
  if (s === 'mon' || s === 'monday' || s === 't2' || s === 'thu 2' || s === '2') return 'Mon';
  if (s === 'tue' || s === 'tues' || s === 'tuesday' || s === 't3' || s === 'thu 3' || s === '3') return 'Tue';
  if (s === 'wed' || s === 'wednesday' || s === 't4' || s === 'thu 4' || s === '4') return 'Wed';
  if (s === 'thu' || s === 'thur' || s === 'thurs' || s === 'thursday' || s === 't5' || s === 'thu 5' || s === '5') return 'Thu';
  if (s === 'fri' || s === 'friday' || s === 't6' || s === 'thu 6' || s === '6') return 'Fri';
  if (s === 'sat' || s === 'saturday' || s === 't7' || s === 'thu 7' || s === '7') return 'Sat';
  if (s === 'sun' || s === 'sunday' || s === 'cn' || s === 'chu nhat') return 'Sun';
  return '';
}

function normalizeTimeAmPm(raw) {
  const s = cleanStr(raw, 24).replace(/\./g, ':').replace(/h/gi, ':').replace(/\s+/g, ' ');
  if (!s) return '';
  const ampmMatch = /^(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM)$/i.exec(s);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = Math.max(0, Math.min(59, Number(ampmMatch[2] || 0)));
    const period = ampmMatch[3].toUpperCase();
    if (h < 1 || h > 12) h = h % 12 === 0 ? 12 : h % 12;
    return `${h}:${String(m).padStart(2, '0')} ${period}`;
  }
  const h24Match = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (h24Match) {
    const h24 = Number(h24Match[1]);
    const m = Math.max(0, Math.min(59, Number(h24Match[2])));
    if (h24 >= 0 && h24 <= 23) {
      const period = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${String(m).padStart(2, '0')} ${period}`;
    }
  }
  return s;
}

function normalizeActionTimeSlots(rawSlots) {
  if (!Array.isArray(rawSlots)) return [];
  const out = [];
  for (const slot of rawSlots.slice(0, 7)) {
    if (!slot || typeof slot !== 'object') continue;
    const rawDaysList = [];
    if (Array.isArray(slot.days)) rawDaysList.push(...slot.days);
    else if (typeof slot.days === 'string') rawDaysList.push(...slot.days.split(/[,/|]+/));
    if (typeof slot.day === 'string') rawDaysList.push(...slot.day.split(/[,/|]+/));

    const days = [];
    for (const d of rawDaysList) {
      const norm = normalizeDayToken(d);
      if (norm && !days.includes(norm)) days.push(norm);
    }

    const startTime = normalizeTimeAmPm(slot.startTime || slot.start || '');
    const endTime = normalizeTimeAmPm(slot.endTime || slot.end || '');

    if (days.length > 0) {
      for (const day of days) {
        if (out.length >= 7) break;
        out.push({ days: [day], startTime, endTime });
      }
    } else if (startTime || endTime) {
      if (out.length < 7) out.push({ days: [], startTime, endTime });
    }
  }
  return out.slice(0, 7);
}

function normalizeClassRefs(rawObj) {
  if (!rawObj || typeof rawObj !== 'object') return [];
  const rawList = [];
  for (const key of ['classIds', 'classCodes', 'classes']) {
    const val = rawObj[key];
    if (Array.isArray(val)) rawList.push(...val);
    else if (typeof val === 'string') rawList.push(...val.split(/[,;]+/));
  }
  for (const key of ['classId', 'classCode', 'className', 'class']) {
    const val = rawObj[key];
    if (typeof val === 'string' && val.trim()) rawList.push(val);
  }
  const seen = new Set();
  const out = [];
  for (const r of rawList) {
    const cleaned = cleanStr(r, 120).replace(/^@/, '').trim();
    if (!cleaned) continue;
    const low = cleaned.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    out.push(cleaned);
  }
  return out;
}

function sanitizeStudentPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = cleanStr(raw.name || raw.studentName || '', 120);
  if (!name) return null;
  let age = '';
  if (raw.age !== '' && raw.age != null) {
    const n = Math.round(Number(String(raw.age).trim()));
    if (Number.isFinite(n) && n >= 3 && n <= 99) age = n;
  }
  return {
    name,
    age,
    contact: cleanStr(raw.contact || raw.phone || raw.email || '', 160),
    classRefs: normalizeClassRefs(raw),
    entryLevel: cleanStr(raw.entryLevel || raw.entry || '', 60),
    targetLevel: cleanStr(raw.targetLevel || raw.target || '', 60),
    note: cleanStr(raw.note || '', 1200)
  };
}

export function validateApolloAction(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const type = cleanStr(raw.type, 40);

  if (type === 'create_deck') {
    const title = cleanStr(raw.title, 100);
    if (!title) return null;
    const slides = (Array.isArray(raw.slides) ? raw.slides : []).map(validateSlideObject).filter(Boolean).slice(0, 20);
    if (slides.length === 0) return null;
    return {
      type: 'create_deck',
      summary: cleanStr(raw.summary, 180) || `Create Slide Deck "${title}" (${slides.length} slides)`,
      folderId: cleanStr(raw.folderId, 60) || 'slide-decks',
      subfolderId: cleanStr(raw.subfolderId, 60),
      title,
      subtitle: cleanStr(raw.subtitle, 180),
      slides
    };
  }

  if (type === 'patch_current_slide') {
    const slide = validateSlideObject(raw.slide);
    if (!slide) return null;
    return {
      type: 'patch_current_slide',
      summary: cleanStr(raw.summary, 180) || `Update current slide (${slide.type})`,
      slide
    };
  }

  if (type === 'insert_slides') {
    const slides = (Array.isArray(raw.slides) ? raw.slides : []).map(validateSlideObject).filter(Boolean).slice(0, 12);
    if (slides.length === 0) return null;
    return {
      type: 'insert_slides',
      summary: cleanStr(raw.summary, 180) || `Insert ${slides.length} slide(s)`,
      position: raw.position === 'end' ? 'end' : 'after',
      slides
    };
  }

  if (type === 'create_note') {
    const title = cleanStr(raw.title, 100);
    if (!title) return null;
    const nodes = validateNoteNodes(raw.nodes || raw.content || []);
    return {
      type: 'create_note',
      summary: cleanStr(raw.summary, 180) || `Create Word Note "${title}"`,
      title,
      subtitle: cleanStr(raw.subtitle, 140),
      nodes: nodes.length > 0 ? nodes : [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] }, makeParagraph('')]
    };
  }

  if (type === 'insert_note_blocks') {
    const nodes = validateNoteNodes(raw.nodes || raw.content || []);
    if (nodes.length === 0) return null;
    return {
      type: 'insert_note_blocks',
      summary: cleanStr(raw.summary, 180) || `Insert ${nodes.length} block(s) into current page`,
      mode: raw.mode === 'append' ? 'append' : 'cursor',
      nodes
    };
  }

  if (type === 'replace_selection_note') {
    const nodes = validateNoteNodes(raw.nodes || raw.content || []);
    if (nodes.length === 0) return null;
    return {
      type: 'replace_selection_note',
      summary: cleanStr(raw.summary, 180) || 'Replace selected text in Note',
      nodes
    };
  }

  if (type === 'replace_page_note') {
    const nodes = validateNoteNodes(raw.nodes || raw.content || []);
    if (nodes.length === 0) return null;
    return {
      type: 'replace_page_note',
      summary: cleanStr(raw.summary, 180) || 'Replace current page content',
      nodes
    };
  }

  if (type === 'create_class') {
    const name = cleanStr(raw.name || raw.title || '', 120);
    if (!name) return null;
    const code = cleanStr(raw.code || '', 16).replace(/^@/, '').replace(/[^A-Za-z0-9_-]/g, '');
    const timeSlots = normalizeActionTimeSlots(raw.timeSlots || raw.schedule);
    const students = (Array.isArray(raw.students) ? raw.students : [])
      .slice(0, 30)
      .map(sanitizeStudentPayload)
      .filter(Boolean);
    const defaultSum = students.length > 0
      ? `Create Class "${name}" + ${students.length} student(s)`
      : `Create Class "${name}"`;
    return {
      type: 'create_class',
      summary: cleanStr(raw.summary, 180) || defaultSum,
      name,
      code,
      teacher: cleanStr(raw.teacher || '', 100),
      level: cleanStr(raw.level || '', 80),
      syllabus: cleanStr(raw.syllabus || '', 160),
      location: cleanStr(raw.location || '', 120),
      room: cleanStr(raw.room || '', 80),
      startDate: parseDisplayDateToIso(raw.startDate || ''),
      endDate: parseDisplayDateToIso(raw.endDate || ''),
      timeSlots,
      note: cleanStr(raw.note || '', 1500),
      students
    };
  }

  if (type === 'create_student') {
    const student = sanitizeStudentPayload(raw.student || raw);
    if (!student) return null;
    return {
      type: 'create_student',
      summary: cleanStr(raw.summary, 180) || `Add Student "${student.name}"`,
      student
    };
  }

  if (type === 'create_students') {
    const list = (Array.isArray(raw.students) ? raw.students : [])
      .slice(0, 30)
      .map(sanitizeStudentPayload)
      .filter(Boolean);
    if (list.length === 0) return null;
    return {
      type: 'create_students',
      summary: cleanStr(raw.summary, 180) || `Add ${list.length} student(s)`,
      students: list
    };
  }

  return null;
}

const ALLOWED_ACTION_TYPE_RE = /\{\s*"type"\s*:\s*"(create_deck|patch_current_slide|insert_slides|create_note|insert_note_blocks|replace_selection_note|replace_page_note|create_class|create_student|create_students)"/;

function findBalancedJsonEnd(str, startIdx) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function extractApolloActions(rawText) {
  let text = stripThinkingBlocks(sanitizeNoDashes(rawText || ''));
  const actions = [];
  const actionRe = /```apollo-action\s*([\s\S]*?)```/g;
  let match;
  while ((match = actionRe.exec(text)) !== null) {
    const jsonBody = (match[1] || '').trim();
    if (!jsonBody) continue;
    try {
      const parsed = JSON.parse(jsonBody);
      const valid = validateApolloAction(parsed);
      if (valid) actions.push(valid);
    } catch {
      // Ignore malformed JSON action blocks gracefully
    }
  }

  const jsonFallbackRe = /```json\s*([\s\S]*?)```/gi;
  text = text.replace(jsonFallbackRe, (fullBlock, body) => {
    const jsonBody = (body || '').trim();
    if (!jsonBody) return fullBlock;
    try {
      const parsed = JSON.parse(jsonBody);
      const valid = validateApolloAction(parsed);
      if (valid) {
        actions.push(valid);
        return '';
      }
    } catch {}
    return fullBlock;
  });

  const stripped = stripApolloActionBlocks(text);
  let displayText = stripped.displayText;
  let hasPendingAction = stripped.hasPendingAction;

  let cursor = 0;
  while (cursor < displayText.length) {
    const slice = displayText.slice(cursor);
    const bareMatch = ALLOWED_ACTION_TYPE_RE.exec(slice);
    if (!bareMatch) break;

    const startIdx = cursor + bareMatch.index;
    const endIdx = findBalancedJsonEnd(displayText, startIdx);
    if (endIdx < 0) {
      hasPendingAction = true;
      displayText = displayText.slice(0, startIdx);
      break;
    }

    const candidate = displayText.slice(startIdx, endIdx + 1);
    let parsedValid = null;
    try {
      const parsed = JSON.parse(candidate);
      parsedValid = validateApolloAction(parsed);
    } catch {}

    if (parsedValid) {
      actions.push(parsedValid);
      displayText = displayText.slice(0, startIdx) + displayText.slice(endIdx + 1);
      cursor = startIdx;
    } else {
      cursor = endIdx + 1;
    }
  }

  return { displayText: displayText.trim(), actions, hasPendingAction };
}
