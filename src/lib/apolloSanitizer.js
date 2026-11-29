let domPurifyPromise;

const ALLOWED_ELEMENTS = [
  'p',
  'br',
  'strong',
  'em',
  'b',
  'i',
  'u',
  'mark',
  'ul',
  'ol',
  'li',
  'blockquote',
  'h3',
  'h4',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr'
];

const ALLOWED_ATTRS = ['class'];

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

export function sanitizeNoDashes(str) {
  return String(str ?? '').replace(/[\u2014\u2013]/g, '-');
}

function escHtml(str) {
  return sanitizeNoDashes(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(raw) {
  let out = escHtml(raw);
  out = out.replace(/==([^=\n]+)==/g, '<mark class="apollo-hl">$1</mark>');
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  return out;
}

const COMPLETE_THOUGHT_PATTERNS = [
  /<think>[\s\S]*?<\/think>/gi,
  /<thought>[\s\S]*?<\/thought>/gi,
  /<thinking>[\s\S]*?<\/thinking>/gi,
  /<\|thought\|>[\s\S]*?<\|\/thought\|>/gi,
  /<\|channel>thought[\s\S]*?<channel\|>/gi
];

const UNCLOSED_THOUGHT_PATTERN = /<(?:think|thought|thinking|\|thought\|)>[\s\S]*$|<\|channel>thought\b[\s\S]*$/i;

export function stripThinkingBlocks(rawText) {
  let text = String(rawText ?? '');
  for (const re of COMPLETE_THOUGHT_PATTERNS) {
    text = text.replace(re, '');
  }
  text = text.replace(UNCLOSED_THOUGHT_PATTERN, '');
  return text.trimStart();
}

// Strip complete or in-progress apollo-action fenced blocks before showing chat prose
export function stripApolloActionBlocks(rawText) {
  let text = stripThinkingBlocks(sanitizeNoDashes(rawText || ''));
  let hasPendingAction = false;
  text = text.replace(/```apollo-action\b[\s\S]*?```/g, '');
  const openIdx = text.indexOf('```apollo-action');
  if (openIdx >= 0) {
    hasPendingAction = true;
    text = text.slice(0, openIdx);
  }
  return {
    displayText: text.trim(),
    hasPendingAction
  };
}

export function markdownToSafeHtml(markdown) {
  const { displayText } = stripApolloActionBlocks(markdown);
  if (!displayText) return '';

  const lines = displayText.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      html.push('<hr>');
      i += 1;
      continue;
    }

    if (/^#{1,3}\s+/.test(trimmed)) {
      const level = trimmed.startsWith('### ') ? 'h4' : 'h3';
      const content = trimmed.replace(/^#{1,3}\s+/, '');
      html.push(`<${level}>${formatInlineMarkdown(content)}</${level}>`);
      i += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      html.push(`<blockquote><p>${quoteLines.map(formatInlineMarkdown).join('<br>')}</p></blockquote>`);
      continue;
    }

    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const parseRow = (row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseRow(lines[i].trim()));
        i += 1;
      }
      const ths = headers.map((h) => `<th>${formatInlineMarkdown(h)}</th>`).join('');
      const trs = bodyRows
        .map((r) => `<tr>${headers.map((_, idx) => `<td>${formatInlineMarkdown(r[idx] || '')}</td>`).join('')}</tr>`)
        .join('');
      html.push(`<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`);
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`);
        i += 1;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s+|[-*+]\s+|\d+\.\s+|[-*_]{3,}$|\|)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      html.push(`<p>${paraLines.map(formatInlineMarkdown).join('<br>')}</p>`);
    }
  }

  return html.join('');
}

// Render untrusted AI-generated HTML using native Sanitizer API with strict DOMPurify fallback
export async function safeSetHTML(el, html) {
  if (!el) return;
  const cleanStr = sanitizeNoDashes(html || '');
  if ('setHTML' in Element.prototype) {
    el.setHTML(cleanStr, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRS
      }
    });
    return;
  }
  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(cleanStr, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRS,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false
  });
}
