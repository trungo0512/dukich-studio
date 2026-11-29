import React from 'react';
import { Node, Extension, mergeAttributes, generateHTML } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import { TextSelection, Selection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import katex from 'katex';

// Custom fontSize attribute layered onto TextStyle
export const FontSize = Extension.create({
  name: 'fontSize',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {};
              return { style: `font-size: ${attributes.fontSize}` };
            }
          }
        }
      }
    ];
  },
  addCommands() {
    return {
      setFontSize:
        (fontSize) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run()
    };
  }
});

// Custom fontFamily attribute layered onto TextStyle for 2-font Du Kich Studio selector
export const FontFamily = Extension.create({
  name: 'fontFamily',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element) => element.style.fontFamily || null,
            renderHTML: (attributes) => {
              if (!attributes.fontFamily) return {};
              return { style: `font-family: ${attributes.fontFamily}` };
            }
          }
        }
      }
    ];
  },
  addCommands() {
    return {
      setFontFamily:
        (fontFamily) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontFamily }).run(),
      unsetFontFamily:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontFamily: null }).removeEmptyTextStyle().run()
    };
  }
});

// Divider HR supporting 4 visual line styles (solid | dashed | dotted | thick)
export const StyledDivider = Node.create({
  name: 'horizontalRule',
  group: 'block',
  parseHTML() {
    return [{ tag: 'hr' }];
  },
  addAttributes() {
    return {
      variant: {
        default: 'solid',
        parseHTML: (el) => el.getAttribute('data-variant') || 'solid',
        renderHTML: (attrs) => ({ 'data-variant': attrs.variant || 'solid' })
      }
    };
  },
  renderHTML({ HTMLAttributes }) {
    return ['hr', mergeAttributes(HTMLAttributes, { class: 'dk-note-divider' })];
  },
  addCommands() {
    return {
      setStyledDivider:
        (variant = 'solid') =>
        ({ chain }) =>
          chain().insertContent({ type: this.name, attrs: { variant } }).run()
    };
  }
});

function findAncestorDepth($pos, typeName) {
  for (let d = $pos.depth; d > 0; d -= 1) {
    if ($pos.node(d).type.name === typeName) return d;
  }
  return -1;
}

function isLastTextblockInAncestor($pos, ancestorDepth) {
  for (let d = $pos.depth; d > ancestorDepth; d -= 1) {
    const parent = $pos.node(d - 1);
    if ($pos.index(d - 1) !== parent.childCount - 1) return false;
  }
  return true;
}

function exitBlockBelow(state, dispatch, ancestorDepth) {
  const { $from } = state.selection;
  const afterPos = $from.after(ancestorDepth);
  const { tr } = state;
  if (afterPos < state.doc.content.size) {
    tr.setSelection(Selection.near(tr.doc.resolve(afterPos), 1));
  } else {
    const para = state.schema.nodes.paragraph.create();
    tr.insert(afterPos, para);
    tr.setSelection(TextSelection.near(tr.doc.resolve(afterPos + 1)));
  }
  if (dispatch) dispatch(tr.scrollIntoView());
  return true;
}

// Callout box for IELTS Tips, Vocabulary, Grammar Rules, or Warnings
export const CalloutBlock = Node.create({
  name: 'callout',
  group: 'block',
  content: '(paragraph | heading | bulletList | orderedList | taskList | blockquote | codeBlock | horizontalRule | image | table)+',
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: 'info',
        parseHTML: (el) => el.getAttribute('data-tone') || 'info',
        renderHTML: (attrs) => ({ 'data-tone': attrs.tone || 'info' })
      }
    };
  },
  parseHTML() {
    return [{ tag: 'div.dk-note-callout' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'dk-note-callout' }), 0];
  },
  addCommands() {
    return {
      setCallout:
        (tone = 'info') =>
        ({ state, dispatch }) => {
          const { selection } = state;
          const { $from } = selection;
          const calloutDepth = findAncestorDepth($from, this.name);

          if (calloutDepth > 0) {
            const calloutPos = $from.before(calloutDepth);
            const existingNode = $from.node(calloutDepth);
            const tr = state.tr.setNodeMarkup(calloutPos, undefined, {
              ...existingNode.attrs,
              tone
            });
            if (dispatch) dispatch(tr.scrollIntoView());
            return true;
          }

          const calloutType = state.schema.nodes[this.name];
          const paraType = state.schema.nodes.paragraph;
          if (!calloutType || !paraType) return false;

          const calloutNode = calloutType.create({ tone }, paraType.create());
          const tr = state.tr;
          let calloutPos;

          if (
            selection.empty &&
            $from.depth === 1 &&
            $from.parent.type === paraType &&
            $from.parent.content.size === 0
          ) {
            calloutPos = $from.before(1);
            tr.replaceWith($from.before(1), $from.after(1), calloutNode);
          } else {
            calloutPos = $from.depth >= 1 ? $from.after(1) : selection.to;
            tr.insert(calloutPos, calloutNode);
          }

          const afterCallout = calloutPos + calloutNode.nodeSize;
          if (afterCallout >= tr.doc.content.size) {
            tr.insert(afterCallout, paraType.create());
          }

          tr.setSelection(TextSelection.near(tr.doc.resolve(calloutPos + 2)));
          if (dispatch) dispatch(tr.scrollIntoView());
          return true;
        }
    };
  },
  addKeyboardShortcuts() {
    return {
      ArrowDown: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if (!selection.empty) return false;
        const { $from } = selection;
        const calloutDepth = findAncestorDepth($from, this.name);
        if (calloutDepth < 0) return false;
        if (!isLastTextblockInAncestor($from, calloutDepth)) return false;
        if (!editor.view.endOfTextblock('down') && $from.parentOffset !== $from.parent.content.size) {
          return false;
        }
        return exitBlockBelow(state, editor.view.dispatch, calloutDepth);
      },
      'Mod-Enter': ({ editor }) => {
        const { state } = editor;
        const calloutDepth = findAncestorDepth(state.selection.$from, this.name);
        if (calloutDepth < 0) return false;
        return exitBlockBelow(state, editor.view.dispatch, calloutDepth);
      },
      Enter: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if (!selection.empty) return false;
        const { $from } = selection;
        const calloutDepth = findAncestorDepth($from, this.name);
        if (calloutDepth < 0) return false;
        const calloutNode = $from.node(calloutDepth);
        if (
          $from.depth === calloutDepth + 1 &&
          $from.parent.type.name === 'paragraph' &&
          $from.parent.content.size === 0 &&
          $from.index(calloutDepth) === calloutNode.childCount - 1 &&
          calloutNode.childCount >= 2
        ) {
          const tr = state.tr;
          tr.delete($from.before($from.depth), $from.after($from.depth));
          const afterPos = tr.mapping.map($from.after(calloutDepth));
          const nextNode = tr.doc.nodeAt(afterPos);
          if (!nextNode || nextNode.type.name !== 'paragraph' || nextNode.content.size > 0) {
            tr.insert(afterPos, state.schema.nodes.paragraph.create());
          }
          tr.setSelection(TextSelection.near(tr.doc.resolve(afterPos + 1)));
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        }
        return false;
      },
      Backspace: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if (!selection.empty) return false;
        const { $from } = selection;
        const calloutDepth = findAncestorDepth($from, this.name);
        if (calloutDepth < 0) return false;
        const calloutNode = $from.node(calloutDepth);
        if (
          $from.depth === calloutDepth + 1 &&
          calloutNode.childCount === 1 &&
          $from.parent.type.name === 'paragraph' &&
          $from.parent.content.size === 0
        ) {
          const from = $from.before(calloutDepth);
          const to = $from.after(calloutDepth);
          const tr = state.tr.replaceWith(from, to, state.schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1)));
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        }
        return false;
      }
    };
  }
});

// Interactive React NodeView for Toggle/Spoiler Answer block in Edit Mode
function ToggleBlockNodeView({ node, updateAttributes, editor }) {
  const [open, setOpen] = React.useState(true);
  const summary = node.attrs.summary || 'Click to reveal answer';

  return (
    <NodeViewWrapper className={`dk-note-toggle-nv ${open ? 'is-open' : ''}`}>
      <div className="dk-note-toggle-head" contentEditable={false}>
        <button
          type="button"
          className="dk-note-toggle-chev"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle"
        >
          {open ? '▾' : '▸'}
        </button>
        <input
          type="text"
          className="dk-note-toggle-input"
          value={summary}
          readOnly={!editor?.isEditable}
          placeholder="Toggle heading / question..."
          onChange={(e) => updateAttributes({ summary: e.target.value })}
        />
        <span className="dk-note-toggle-pill">TOGGLE</span>
      </div>
      {open ? <NodeViewContent className="dk-note-toggle-body" /> : null}
    </NodeViewWrapper>
  );
}

// Collapsible Answer / Explanation block (renders native <details> in Present Mode)
export const ToggleBlock = Node.create({
  name: 'toggleBlock',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      summary: {
        default: 'Click to reveal answer',
        parseHTML: (el) =>
          el.querySelector('summary')?.textContent || el.getAttribute('data-summary') || 'Click to reveal answer',
        renderHTML: (attrs) => ({ 'data-summary': attrs.summary || 'Click to reveal answer' })
      }
    };
  },
  parseHTML() {
    return [{ tag: 'details.dk-note-toggle' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const sum = node.attrs.summary || 'Click to reveal answer';
    return [
      'details',
      mergeAttributes(HTMLAttributes, { class: 'dk-note-toggle' }),
      ['summary', { class: 'dk-note-toggle-sum' }, sum],
      ['div', { class: 'dk-note-toggle-body' }, 0]
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ToggleBlockNodeView);
  },
  addCommands() {
    return {
      insertToggleBlock:
        (summary = 'Click to reveal answer') =>
        ({ chain }) =>
          chain()
            .insertContent({
              type: this.name,
              attrs: { summary },
              content: [{ type: 'paragraph' }]
            })
            .run()
    };
  }
});

function MathInlineNodeView({ node, updateAttributes, editor }) {
  const latex = typeof node.attrs.latex === 'string' && node.attrs.latex ? node.attrs.latex : 'x^2 + y^2 = z^2';
  let html = '';
  let ok = true;
  try {
    html = katex.renderToString(latex, { throwOnError: false });
  } catch {
    ok = false;
  }

  const handleEdit = () => {
    if (!editor?.isEditable) return;
    const next = window.prompt('Edit LaTeX / KaTeX formula:', latex);
    if (next !== null && next.trim()) {
      updateAttributes({ latex: next.trim() });
    }
  };

  return (
    <NodeViewWrapper as="span" className="dk-note-math-inline" title={latex} onClick={handleEdit}>
      {ok ? <span dangerouslySetInnerHTML={{ __html: html }} /> : <span>{latex}</span>}
    </NodeViewWrapper>
  );
}

// Inline KaTeX formula atom node
export const MathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      latex: {
        default: 'x^2',
        parseHTML: (el) => el.getAttribute('data-latex') || el.textContent || 'x^2',
        renderHTML: (attrs) => ({ 'data-latex': attrs.latex || 'x^2' })
      }
    };
  },
  parseHTML() {
    return [{ tag: 'span.dk-note-math-inline' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const latex = node.attrs.latex || 'x^2';
    return ['span', mergeAttributes(HTMLAttributes, { class: 'dk-note-math-inline' }), latex];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MathInlineNodeView);
  },
  addCommands() {
    return {
      insertMathInline:
        (latex = 'a^2 + b^2 = c^2') =>
        ({ chain }) =>
          chain().insertContent({ type: this.name, attrs: { latex } }).run()
    };
  }
});

export function createNoteExtensions({ placeholder = 'Start typing your lesson note...' } = {}) {
  return [
    StarterKit.configure({
      horizontalRule: false,
      heading: { levels: [1, 2, 3] }
    }),
    Underline,
    TextStyle,
    FontSize,
    FontFamily,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { class: 'dk-note-link', rel: 'noopener noreferrer', target: '_blank' }
    }),
    Image.configure({
      inline: false,
      allowBase64: true,
      HTMLAttributes: { class: 'dk-note-img' }
    }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder }),
    StyledDivider,
    CalloutBlock,
    ToggleBlock,
    MathInline
  ];
}

// Normalize saved note JSON so previously nested callouts do not violate schema constraints
export function sanitizeNoteDoc(doc) {
  if (!doc || typeof doc !== 'object') {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }

  const walkList = (items, insideCallout) => {
    if (!Array.isArray(items)) return [];
    const out = [];
    for (const node of items) {
      if (!node || typeof node !== 'object') continue;
      if (node.type === 'callout') {
        const inner = walkList(node.content, true);
        if (insideCallout) {
          out.push(...inner);
        } else {
          out.push({
            ...node,
            content: inner.length > 0 ? inner : [{ type: 'paragraph' }]
          });
        }
        continue;
      }
      if (node.type === 'mathInline') {
        out.push({
          ...node,
          attrs: {
            ...(node.attrs && typeof node.attrs === 'object' ? node.attrs : {}),
            latex: typeof node.attrs?.latex === 'string' ? node.attrs.latex : ''
          }
        });
        continue;
      }
      if (Array.isArray(node.content)) {
        out.push({
          ...node,
          content: walkList(node.content, insideCallout)
        });
      } else {
        out.push(node);
      }
    }
    return out;
  };

  const sanitizedContent = walkList(doc.content, false);
  return {
    ...doc,
    type: doc.type || 'doc',
    content: sanitizedContent.length > 0 ? sanitizedContent : [{ type: 'paragraph' }]
  };
}

// Convert Tiptap JSON document for one A4 page into styled HTML (with KaTeX hydrated cleanly)
export function renderNotePageHtml(contentJson, extensions) {
  const safeDoc = sanitizeNoteDoc(contentJson);
  let rawHtml = '';
  try {
    rawHtml = generateHTML(safeDoc, extensions);
  } catch {
    return '<p></p>';
  }
  if (typeof document === 'undefined') return rawHtml;
  const host = document.createElement('div');
  host.innerHTML = rawHtml;
  host.querySelectorAll('.dk-note-math-inline[data-latex]').forEach((el) => {
    const latex = el.getAttribute('data-latex') || el.textContent || '';
    try {
      el.innerHTML = katex.renderToString(latex, { throwOnError: false });
    } catch {
      el.textContent = latex;
    }
  });
  return host.innerHTML;
}

// Extract plain snippet & H1-H3 outline headings from a page JSON
export function extractPageSummary(contentJson) {
  const headings = [];
  let preview = '';

  const collectText = (node) => {
    if (!node) return '';
    if (typeof node.text === 'string') return node.text;
    if (!Array.isArray(node.content)) return '';
    return node.content.map(collectText).join('');
  };

  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'heading') {
      const txt = collectText(node).trim();
      if (txt) {
        headings.push({ level: Number(node.attrs?.level) || 1, text: txt });
        if (!preview) preview = txt;
      }
    } else if (node.type === 'paragraph' && !preview) {
      const txt = collectText(node).trim();
      if (txt) preview = txt;
    }
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  };

  walk(contentJson);
  return { headings, preview: preview.slice(0, 72) };
}
