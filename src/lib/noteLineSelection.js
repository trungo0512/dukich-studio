import { Selection } from '@tiptap/pm/state';

function safeCoords(view, pos, assoc = 1) {
  try {
    return view.coordsAtPos(pos, assoc);
  } catch {
    return null;
  }
}

/**
 * Returns true when pointer is over the left page margin beside the ProseMirror content area.
 */
export function isInLeftSelectionGutter(sheetEl, pmEl, clientX, clientY) {
  if (!sheetEl || !pmEl) return false;
  const sheetRect = sheetEl.getBoundingClientRect();
  const pmRect = pmEl.getBoundingClientRect();
  if (pmRect.left - sheetRect.left < 6) return false;
  return (
    clientX >= sheetRect.left &&
    clientX < pmRect.left + 4 &&
    clientY >= pmRect.top - 8 &&
    clientY <= pmRect.bottom + 8
  );
}

/**
 * Maps a viewport Y coordinate to the exact rendered visual line range [from, to]
 * and its enclosing textblock range [blockFrom, blockTo] inside a Tiptap/ProseMirror editor.
 */
export function getVisualLineRangeAtY(editor, clientY) {
  const view = editor?.view;
  if (!view || !view.dom) return null;

  const pmRect = view.dom.getBoundingClientRect();
  if (pmRect.height <= 0) return null;

  const y = Math.max(pmRect.top + 4, Math.min(pmRect.bottom - 4, clientY));
  const candidates = Array.from(view.dom.querySelectorAll('p, h1, h2, h3, pre'));

  let bestEl = null;
  let bestRect = null;
  let bestDist = Infinity;

  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) continue;
    if (y >= r.top && y <= r.bottom) {
      bestEl = el;
      bestRect = r;
      bestDist = 0;
      break;
    }
    const dist = y < r.top ? r.top - y : y - r.bottom;
    if (dist < bestDist) {
      bestDist = dist;
      bestEl = el;
      bestRect = r;
    }
  }

  const probeLeft = bestRect ? Math.max(pmRect.left + 2, bestRect.left + 2) : pmRect.left + 2;
  const probeRight = bestRect ? Math.min(pmRect.right - 2, bestRect.right - 2) : pmRect.right - 2;
  const probeY = bestRect ? Math.max(bestRect.top + 2, Math.min(bestRect.bottom - 2, y)) : y;

  let leftHit = view.posAtCoords({ left: probeLeft, top: probeY });
  if (!leftHit) {
    leftHit = view.posAtCoords({ left: pmRect.left + 4, top: probeY });
  }

  let basePos = leftHit?.pos;
  if (basePos === undefined && bestEl) {
    try {
      basePos = view.posAtDOM(bestEl, 0);
    } catch {}
  }
  if (basePos === undefined) return null;

  const doc = view.state.doc;
  const clampedPos = Math.max(0, Math.min(doc.content.size, basePos));
  let $pos = doc.resolve(clampedPos);
  if (!$pos.parent.isTextblock) {
    const near = Selection.near($pos, 1);
    $pos = doc.resolve(near.from);
    if (!$pos.parent.isTextblock) return null;
  }

  const blockFrom = $pos.start();
  const blockTo = $pos.end();
  if (blockFrom === blockTo) {
    return { from: blockFrom, to: blockTo, blockFrom, blockTo };
  }

  const seedStart = Math.max(blockFrom, Math.min(blockTo, leftHit ? leftHit.pos : blockFrom));
  const cFwd = safeCoords(view, seedStart < blockTo ? seedStart : blockTo, 1);
  const cBack = safeCoords(view, seedStart > blockFrom ? seedStart : blockFrom, -1);
  let refCoords = cFwd || cBack;
  if (cFwd && cBack) {
    const midFwd = (cFwd.top + cFwd.bottom) / 2;
    const midBack = (cBack.top + cBack.bottom) / 2;
    refCoords = Math.abs(midBack - probeY) < Math.abs(midFwd - probeY) ? cBack : cFwd;
  }
  if (!refCoords) {
    return { from: blockFrom, to: blockTo, blockFrom, blockTo };
  }

  const tol = Math.max(5, (refCoords.bottom - refCoords.top) * 0.48);

  let lineFrom = seedStart;
  while (lineFrom > blockFrom) {
    const c = safeCoords(view, lineFrom - 1, 1);
    if (!c || Math.abs(c.top - refCoords.top) > tol) break;
    lineFrom -= 1;
  }

  const rightHit = view.posAtCoords({ left: probeRight, top: probeY });
  let lineTo =
    rightHit && rightHit.pos >= lineFrom && rightHit.pos <= blockTo
      ? rightHit.pos
      : lineFrom;

  while (lineTo > lineFrom) {
    const c = safeCoords(view, lineTo, -1);
    if (!c || c.top - refCoords.top <= tol) break;
    lineTo -= 1;
  }
  while (lineTo < blockTo) {
    const c = safeCoords(view, lineTo + 1, -1);
    if (!c || Math.abs(c.top - refCoords.top) > tol) break;
    lineTo += 1;
  }

  return {
    from: lineFrom,
    to: Math.max(lineFrom, lineTo),
    blockFrom,
    blockTo
  };
}
