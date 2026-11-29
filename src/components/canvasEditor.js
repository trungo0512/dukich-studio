/**
 * Interactive Freeform Canvas Controller for slides with `type: 'canvas'`.
 * Active ONLY when Slide Studio is open and the current slide is a blank canvas.
 * Handles pointer selection, free moving, 8-handle resizing, snap guides, and canvas drag-drop.
 */

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function createDefaultCanvasElement(kind, dropPos = null) {
  const id = `cv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const defaults = {
    text: {
      w: 44,
      h: 16,
      text: 'This is a **text** block',
      fontSize: 2.2,
      fontWeight: 700,
      align: 'left',
      color: 'ink',
      bg: 'transparent',
      border: false,
      radius: 8,
      opacity: 100
    },
    card: {
      w: 36,
      h: 28,
      title: 'Note Card',
      text: 'Write key explanation, rule, or example here.',
      fontSize: 1.35,
      fontWeight: 500,
      align: 'left',
      color: 'ink',
      bg: 'card',
      border: true,
      radius: 12,
      opacity: 100
    },
    image: {
      w: 38,
      h: 42,
      image: '',
      imageFit: 'cover',
      color: 'ink',
      bg: 'elevated',
      border: true,
      radius: 10,
      opacity: 100
    },
    shape: {
      w: 24,
      h: 28,
      shapeKind: 'rect',
      text: '',
      fontSize: 1.4,
      fontWeight: 600,
      align: 'center',
      color: 'ink',
      bg: 'accent-soft',
      border: true,
      radius: 12,
      opacity: 100
    },
    badge: {
      w: 20,
      h: 7.5,
      text: 'KEY TAG',
      fontSize: 1.05,
      fontWeight: 700,
      align: 'center',
      color: 'white',
      bg: 'accent',
      border: false,
      radius: 99,
      opacity: 100
    },
    line: {
      w: 34,
      h: 5,
      lineArrow: true,
      color: 'accent',
      bg: 'transparent',
      border: false,
      radius: 0,
      opacity: 100
    }
  };

  const base = defaults[kind] || defaults.text;
  const cx = dropPos ? dropPos.x : 50;
  const cy = dropPos ? dropPos.y : 50;
  const x = Math.max(2, Math.min(98 - base.w, Math.round((cx - base.w / 2) * 10) / 10));
  const y = Math.max(2, Math.min(98 - base.h, Math.round((cy - base.h / 2) * 10) / 10));

  return {
    id,
    kind,
    x,
    y,
    ...base
  };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createCanvasEditor({
  getStageEl,
  getSlide,
  isOpen,
  getSelectedId,
  onSelect,
  onMutate,
  onDropNewElement,
  onDropImageFile,
  onRequestEditFocus
}) {
  let boundCanvasEl = null;
  let dragState = null;

  function findCanvasEl() {
    const stage = getStageEl?.();
    return stage?.querySelector('.layout-canvas[data-cv-stage]') || null;
  }

  function ensureOverlayLayer(canvasEl) {
    let layer = canvasEl.querySelector('.cv-overlay-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'cv-overlay-layer';
      layer.innerHTML = `
        <div class="cv-guide-x" hidden></div>
        <div class="cv-guide-y" hidden></div>
        <div class="cv-sel-box" hidden>
          ${HANDLES.map((h) => `<span class="cv-handle cv-h-${h}" data-cv-handle="${h}"></span>`).join('')}
          <div class="cv-dim-pill" hidden></div>
        </div>
      `;
      canvasEl.appendChild(layer);
    }
    return layer;
  }

  function syncOverlay() {
    const canvasEl = findCanvasEl();
    if (!canvasEl) {
      boundCanvasEl = null;
      return;
    }

    if (boundCanvasEl !== canvasEl) {
      bindCanvasEvents(canvasEl);
    }

    const slide = getSlide?.();
    const active = Boolean(isOpen?.() && slide?.type === 'canvas');
    const selId = active ? getSelectedId?.() : null;

    canvasEl.querySelectorAll('.cv-el').forEach((node) => {
      node.classList.toggle('is-selected', Boolean(selId && node.dataset.cvId === selId));
    });

    const layer = canvasEl.querySelector('.cv-overlay-layer');
    if (!active) {
      if (layer) layer.remove();
      return;
    }

    const ensured = ensureOverlayLayer(canvasEl);
    const selBox = ensured.querySelector('.cv-sel-box');
    const selectedEl = selId
      ? (Array.isArray(slide.elements) ? slide.elements.find((el) => el.id === selId) : null)
      : null;

    if (!selBox) return;
    if (!selectedEl) {
      selBox.hidden = true;
      return;
    }

    selBox.hidden = false;
    selBox.style.left = `${selectedEl.x}%`;
    selBox.style.top = `${selectedEl.y}%`;
    selBox.style.width = `${selectedEl.w}%`;
    selBox.style.height = `${selectedEl.h}%`;
  }

  function computeSnapTargets(slide, excludeId) {
    const xs = [0, 50, 100];
    const ys = [0, 50, 100];
    if (Array.isArray(slide?.elements)) {
      slide.elements.forEach((other) => {
        if (!other || other.id === excludeId) return;
        const ox = Number(other.x) || 0;
        const oy = Number(other.y) || 0;
        const ow = Number(other.w) || 10;
        const oh = Number(other.h) || 10;
        xs.push(ox, ox + ow / 2, ox + ow);
        ys.push(oy, oy + oh / 2, oy + oh);
      });
    }
    return { xs, ys };
  }

  function snapMoveAxis(pos, size, targets, threshold = 1.1) {
    const candidates = [
      { edge: pos, offset: 0 },
      { edge: pos + size / 2, offset: size / 2 },
      { edge: pos + size, offset: size }
    ];
    let bestDelta = threshold + 1;
    let snappedPos = pos;
    let guideVal = null;

    for (const c of candidates) {
      for (const tgt of targets) {
        const diff = Math.abs(c.edge - tgt);
        if (diff < bestDelta) {
          bestDelta = diff;
          snappedPos = tgt - c.offset;
          guideVal = tgt;
        }
      }
    }
    return { pos: snappedPos, guide: guideVal };
  }

  function snapEdge(edgeVal, targets, threshold = 1.0) {
    let bestDiff = threshold + 1;
    let snapped = edgeVal;
    let guideVal = null;
    for (const tgt of targets) {
      const diff = Math.abs(edgeVal - tgt);
      if (diff < bestDiff) {
        bestDiff = diff;
        snapped = tgt;
        guideVal = tgt;
      }
    }
    return { val: snapped, guide: guideVal };
  }

  function hideGuidesAndDim(canvasEl) {
    const gx = canvasEl?.querySelector('.cv-guide-x');
    const gy = canvasEl?.querySelector('.cv-guide-y');
    const dim = canvasEl?.querySelector('.cv-dim-pill');
    if (gx) gx.hidden = true;
    if (gy) gy.hidden = true;
    if (dim) dim.hidden = true;
  }

  function handleWindowPointerMove(e) {
    if (!dragState) return;
    const {
      canvasEl,
      el,
      elNode,
      selBox,
      mode,
      handle,
      startX,
      startY,
      rect,
      origX,
      origY,
      origW,
      origH,
      targets
    } = dragState;

    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - startX) / rect.width) * 100;
    const dyPct = ((e.clientY - startY) / rect.height) * 100;
    const allowSnap = !e.altKey;

    let nextX = origX;
    let nextY = origY;
    let nextW = origW;
    let nextH = origH;
    let guideX = null;
    let guideY = null;

    const minW = 4;
    const minH = el.kind === 'line' ? 2 : 3;

    if (mode === 'move') {
      nextX = clamp(origX + dxPct, -5, 105 - origW);
      nextY = clamp(origY + dyPct, -5, 105 - origH);
      if (allowSnap) {
        const sx = snapMoveAxis(nextX, origW, targets.xs);
        const sy = snapMoveAxis(nextY, origH, targets.ys);
        nextX = sx.pos;
        nextY = sy.pos;
        guideX = sx.guide;
        guideY = sy.guide;
      }
    } else if (mode === 'resize') {
      const hasL = handle.includes('w');
      const hasR = handle.includes('e');
      const hasT = handle.includes('n');
      const hasB = handle.includes('s');

      if (hasL) {
        let candL = clamp(origX + dxPct, -5, origX + origW - minW);
        if (allowSnap) {
          const s = snapEdge(candL, targets.xs);
          if (s.guide !== null && origX + origW - s.val >= minW) {
            candL = s.val;
            guideX = s.guide;
          }
        }
        nextW = origX + origW - candL;
        nextX = candL;
      } else if (hasR) {
        let candR = clamp(origX + origW + dxPct, origX + minW, 105);
        if (allowSnap) {
          const s = snapEdge(candR, targets.xs);
          if (s.guide !== null && s.val - origX >= minW) {
            candR = s.val;
            guideX = s.guide;
          }
        }
        nextW = candR - origX;
      }

      if (hasT) {
        let candT = clamp(origY + dyPct, -5, origY + origH - minH);
        if (allowSnap) {
          const s = snapEdge(candT, targets.ys);
          if (s.guide !== null && origY + origH - s.val >= minH) {
            candT = s.val;
            guideY = s.guide;
          }
        }
        nextH = origY + origH - candT;
        nextY = candT;
      } else if (hasB) {
        let candB = clamp(origY + origH + dyPct, origY + minH, 105);
        if (allowSnap) {
          const s = snapEdge(candB, targets.ys);
          if (s.guide !== null && s.val - origY >= minH) {
            candB = s.val;
            guideY = s.guide;
          }
        }
        nextH = candB - origY;
      }

      if (e.shiftKey && (hasL || hasR) && (hasT || hasB) && origH > 0) {
        const ratio = origW / origH;
        const scaledH = clamp(nextW / ratio, minH, 105);
        if (hasT) nextY = origY + origH - scaledH;
        nextH = scaledH;
      }
    }

    nextX = round1(nextX);
    nextY = round1(nextY);
    nextW = round1(nextW);
    nextH = round1(nextH);

    dragState.currX = nextX;
    dragState.currY = nextY;
    dragState.currW = nextW;
    dragState.currH = nextH;

    elNode.style.left = `${nextX}%`;
    elNode.style.top = `${nextY}%`;
    elNode.style.width = `${nextW}%`;
    elNode.style.height = `${nextH}%`;

    if (selBox) {
      selBox.style.left = `${nextX}%`;
      selBox.style.top = `${nextY}%`;
      selBox.style.width = `${nextW}%`;
      selBox.style.height = `${nextH}%`;
    }

    const gxEl = canvasEl.querySelector('.cv-guide-x');
    const gyEl = canvasEl.querySelector('.cv-guide-y');
    const dimEl = canvasEl.querySelector('.cv-dim-pill');

    if (gxEl) {
      gxEl.hidden = guideX === null;
      if (guideX !== null) gxEl.style.left = `${guideX}%`;
    }
    if (gyEl) {
      gyEl.hidden = guideY === null;
      if (guideY !== null) gyEl.style.top = `${guideY}%`;
    }
    if (dimEl) {
      dimEl.hidden = false;
      dimEl.textContent =
        mode === 'move'
          ? `${nextX.toFixed(0)}%, ${nextY.toFixed(0)}%`
          : `${nextW.toFixed(0)}% × ${nextH.toFixed(0)}%`;
    }
  }

  function handleWindowPointerUp() {
    if (!dragState) return;
    const { canvasEl, el, origX, origY, origW, origH, currX, currY, currW, currH } = dragState;
    hideGuidesAndDim(canvasEl);
    window.removeEventListener('pointermove', handleWindowPointerMove);
    window.removeEventListener('pointerup', handleWindowPointerUp);
    dragState = null;

    const changed =
      Math.abs(currX - origX) > 0.05 ||
      Math.abs(currY - origY) > 0.05 ||
      Math.abs(currW - origW) > 0.05 ||
      Math.abs(currH - origH) > 0.05;

    if (changed) {
      el.x = currX;
      el.y = currY;
      el.w = currW;
      el.h = currH;
      onMutate?.();
    }
  }

  function bindCanvasEvents(canvasEl) {
    boundCanvasEl = canvasEl;

    canvasEl.addEventListener('pointerdown', (e) => {
      if (!isOpen?.()) return;
      const slide = getSlide?.();
      if (!slide || slide.type !== 'canvas') return;
      if (e.button !== 0) return;

      const handleEl = e.target.closest('[data-cv-handle]');
      if (handleEl) {
        const selId = getSelectedId?.();
        const el = slide.elements?.find((item) => item.id === selId);
        const elNode = selId ? canvasEl.querySelector(`.cv-el[data-cv-id="${selId}"]`) : null;
        const selBox = canvasEl.querySelector('.cv-sel-box');
        if (!el || !elNode) return;
        e.preventDefault();
        e.stopPropagation();
        dragState = {
          canvasEl,
          el,
          elNode,
          selBox,
          mode: 'resize',
          handle: handleEl.dataset.cvHandle,
          startX: e.clientX,
          startY: e.clientY,
          rect: canvasEl.getBoundingClientRect(),
          origX: Number(el.x) || 0,
          origY: Number(el.y) || 0,
          origW: Number(el.w) || 20,
          origH: Number(el.h) || 12,
          currX: Number(el.x) || 0,
          currY: Number(el.y) || 0,
          currW: Number(el.w) || 20,
          currH: Number(el.h) || 12,
          targets: computeSnapTargets(slide, el.id)
        };
        window.addEventListener('pointermove', handleWindowPointerMove);
        window.addEventListener('pointerup', handleWindowPointerUp);
        return;
      }

      const elNode = e.target.closest('.cv-el[data-cv-id]');
      if (!elNode) {
        onSelect?.(null);
        return;
      }

      const elId = elNode.dataset.cvId;
      const el = slide.elements?.find((item) => item.id === elId);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();

      onSelect?.(elId);
      const selBox = canvasEl.querySelector('.cv-sel-box');
      dragState = {
        canvasEl,
        el,
        elNode,
        selBox,
        mode: 'move',
        handle: '',
        startX: e.clientX,
        startY: e.clientY,
        rect: canvasEl.getBoundingClientRect(),
        origX: Number(el.x) || 0,
        origY: Number(el.y) || 0,
        origW: Number(el.w) || 20,
        origH: Number(el.h) || 12,
        currX: Number(el.x) || 0,
        currY: Number(el.y) || 0,
        currW: Number(el.w) || 20,
        currH: Number(el.h) || 12,
        targets: computeSnapTargets(slide, el.id)
      };
      window.addEventListener('pointermove', handleWindowPointerMove);
      window.addEventListener('pointerup', handleWindowPointerUp);
    });

    canvasEl.addEventListener('dblclick', (e) => {
      if (!isOpen?.()) return;
      const elNode = e.target.closest('.cv-el[data-cv-id]');
      if (!elNode) return;
      e.preventDefault();
      e.stopPropagation();
      onRequestEditFocus?.(elNode.dataset.cvId);
    });

    canvasEl.addEventListener('dragover', (e) => {
      if (!isOpen?.()) return;
      const types = Array.from(e.dataTransfer?.types || []);
      if (types.includes('application/x-dk-canvas-kind') || types.includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        canvasEl.classList.add('is-cv-dropover');
      }
    });

    canvasEl.addEventListener('dragleave', (e) => {
      if (!canvasEl.contains(e.relatedTarget)) {
        canvasEl.classList.remove('is-cv-dropover');
      }
    });

    canvasEl.addEventListener('drop', (e) => {
      canvasEl.classList.remove('is-cv-dropover');
      if (!isOpen?.()) return;
      const rect = canvasEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dropPos = {
        x: clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96),
        y: clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96)
      };

      const kind = e.dataTransfer?.getData('application/x-dk-canvas-kind');
      if (kind) {
        e.preventDefault();
        e.stopPropagation();
        onDropNewElement?.(kind, dropPos);
        return;
      }

      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) {
        e.preventDefault();
        e.stopPropagation();
        onDropImageFile?.(file, dropPos);
      }
    });
  }

  function destroy() {
    window.removeEventListener('pointermove', handleWindowPointerMove);
    window.removeEventListener('pointerup', handleWindowPointerUp);
    dragState = null;
    boundCanvasEl = null;
  }

  return {
    syncOverlay,
    destroy
  };
}
