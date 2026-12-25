import { createOptimizedPicture, loadCSS } from '../../scripts/aem.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const IMAGE = 'img:not(.icon img)';
const DESKTOP = window.matchMedia('(width >= 1100px)');

// how the threads are wound: pixels a second, and the pause before they all set off
const WINDING_SPEED = 460;
const START_DELAY = 0.6;

function svg(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
  return el;
}

/** Small prints need small files: swap the authored picture for one at print size. */
function resizeImage(img, width) {
  const sized = createOptimizedPicture(img.src, img.alt, false, [{ width }]);
  const sizedImg = sized.querySelector('img');
  // width and height reserve the space; the data attributes keep it editable in layout view
  ['width', 'height', 'data-image-index', 'data-image-version'].forEach((name) => {
    if (img.hasAttribute(name)) sizedImg.setAttribute(name, img.getAttribute(name));
  });
  sizedImg.draggable = false;
  (img.closest('picture') || img).replaceWith(sized);
}

function decoratePiece(row, isTarget) {
  row.classList.add('case-board-piece');
  if (isTarget) row.classList.add('case-board-target');

  const img = row.querySelector(IMAGE);
  if (img) {
    // image and text may share a cell or sit in two, in either order
    // local pages have no <picture>
    const photo = document.createElement('div');
    photo.className = 'case-board-photo';
    const media = img.closest('picture') || img;
    const wrapper = media.parentElement;
    photo.append(media);
    if (wrapper !== row && !wrapper.innerHTML.trim()) wrapper.remove();
    row.prepend(photo);
    row.classList.add('case-board-print');
    resizeImage(img, isTarget ? '900' : '500');
  } else {
    row.classList.add('case-board-note');
  }

  // the first cell with text is the front, the next one is the letter on the back
  let back;
  [...row.children].forEach((cell) => {
    if (cell.classList.contains('case-board-photo')) return;
    if (!cell.textContent.trim()) {
      cell.remove();
    } else if (!row.querySelector('.case-board-text')) {
      cell.classList.add('case-board-text');
    } else if (!back) {
      back = cell;
      back.classList.add('case-board-letter');
      back.hidden = true;
    } else {
      back.append(...cell.childNodes);
      cell.remove();
    }
  });

  const heading = row.querySelector('.case-board-text :is(h2, h3, h4, h5, h6)');
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'case-board-open';
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-label', `Open ${heading?.textContent.trim() || img?.alt || 'this piece'}`);
  row.append(open);
}

/** An invisible spot on a piece where the thread is pinned. CSS decides where it sits. */
function addAnchor(piece, name = '') {
  const anchor = document.createElement('span');
  anchor.className = `case-board-anchor ${name}`.trim();
  anchor.setAttribute('aria-hidden', 'true');
  piece.append(anchor);
  return anchor;
}

/**
 * The first row is the target. After it, a heading 3 opens a lead and the rows
 * below it are that lead's evidence.
 */
function readBoard(rows) {
  const [target, ...pieces] = rows;
  const leads = [];
  pieces.forEach((piece) => {
    if (!leads.length || piece.querySelector('.case-board-text h3')) leads.push([]);
    const lead = leads[leads.length - 1];
    lead.push({ piece, anchor: addAnchor(piece) });
    piece.dataset.slot = `${leads.length}-${lead.length}`;
  });
  const targetAnchors = leads.map((lead, i) => addAnchor(target, `case-board-anchor-${i + 1}`));
  return { target, leads, targetAnchors };
}

/** Wide: every lead ends at the target. Narrow: one thread runs down from the target. */
function getThreads({ target, leads, targetAnchors }) {
  const ends = targetAnchors.map((anchor) => ({ piece: target, anchor }));
  if (DESKTOP.matches) return leads.map((lead, i) => [...lead, ends[i]]);
  return leads.length ? [[ends[0], ...leads.flat()]] : [];
}

/** A hanging line between two pins, cut short at t (0 to 1) while it is being wound. */
function hang(from, to, sag, t) {
  const mix = (a, b) => a + (b - a) * t;
  const bend = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + sag * 2 };
  const c = { x: mix(from.x, bend.x), y: mix(from.y, bend.y) };
  const end = { x: mix(c.x, mix(bend.x, to.x)), y: mix(c.y, mix(bend.y, to.y)) };
  return `Q${c.x} ${c.y} ${end.x} ${end.y}`;
}

function createThreads(block, board) {
  const layer = svg('svg', { class: 'case-board-threads', 'aria-hidden': 'true' });
  const offsets = new Map();
  const seen = new Set();
  let threads = [];
  let settled = false;
  let frame;
  let lastTime;

  const getOffset = (piece) => offsets.get(piece) || { x: 0, y: 0 };

  const build = () => {
    layer.replaceChildren();
    threads = getThreads(board).map((stops) => {
      const lines = ['shadow', 'yarn', 'twist'].map((name) => svg('path', { class: `case-board-${name}` }));
      const pins = stops.map(() => {
        const pin = svg('g');
        const body = svg('g', { class: 'case-board-pin' });
        pin.append(body);
        body.append(
          svg('ellipse', {
            class: 'case-board-pin-shadow', cx: 4, cy: 6, rx: 7, ry: 5,
          }),
          svg('circle', { class: 'case-board-pin-loop', r: 7.5 }),
          svg('circle', { class: 'case-board-pin-head', r: 6 }),
          svg('circle', {
            class: 'case-board-pin-light', cx: -2, cy: -2, r: 1.75,
          }),
        );
        return pin;
      });
      // the loose end, visible while the thread is on its way
      const tip = svg('circle', { class: 'case-board-tip', r: 4.5 });
      layer.append(...lines, ...pins, tip);
      // progress counts pins: 1.5 is halfway between the second and the third
      return {
        stops, lines, pins, progress: -1, tip, delay: START_DELAY,
      };
    });
  };

  /** The thread runs on to the last pin the visitor has scrolled to. */
  const getGoal = ({ stops }) => {
    const next = stops.findIndex(({ piece }) => !seen.has(piece));
    return (next < 0 ? stops.length : next) - 1;
  };

  /** Winds a thread on by one frame. Returns true while it has further to go. */
  const wind = (thread, points, seconds) => {
    const goal = getGoal(thread);
    if (thread.progress >= goal) return false;
    // the thread is a line being drawn, so it runs with reduced motion too (see DESIGN.md)
    if (settled) {
      thread.progress = goal;
      return false;
    }
    if (thread.delay > 0) {
      thread.delay -= seconds;
      return true;
    }
    if (thread.progress < 0) thread.progress = 0;
    const i = Math.floor(thread.progress);
    if (i < goal) {
      const length = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y) || 1;
      // a hand slows down at each pin to wrap the thread around it
      const speed = WINDING_SPEED * (0.35 + Math.sin(Math.PI * (thread.progress - i)));
      thread.progress = Math.min(goal, i + 1, thread.progress + (speed * seconds) / length);
    }
    return thread.progress < goal;
  };

  const draw = (time) => {
    frame = null;
    const seconds = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
    let winding = false;
    const origin = block.getBoundingClientRect();
    // read every position first, then write
    const measured = threads.map(({ stops }) => stops.map(({ piece, anchor }) => {
      const { left, top } = anchor.getBoundingClientRect();
      return { x: left - origin.left, y: top - origin.top, offset: getOffset(piece) };
    }));
    measured.forEach((points, t) => {
      const { lines, pins } = threads[t];
      winding = wind(threads[t], points, seconds) || winding;
      const { progress, tip, stops } = threads[t];
      const d = points.map((to, i) => {
        if (progress <= i - 1) return '';
        if (!i) return `M${to.x} ${to.y}`;
        const from = points[i - 1];
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        // the thread was cut to fit the undisturbed board, so moving a piece closer leaves slack
        const cut = Math.hypot(
          (to.x - to.offset.x) - (from.x - from.offset.x),
          (to.y - to.offset.y) - (from.y - from.offset.y),
        );
        const sag = length * 0.025 + Math.sqrt(0.375 * length * Math.max(0, cut - length));
        return hang(from, to, sag, Math.min(1, progress - i + 1));
      }).join('');
      lines.forEach((line) => line.setAttribute('d', d));
      const running = progress > 0 && progress < stops.length - 1;
      tip.classList.toggle('is-running', running);
      if (running) {
        const { x, y } = lines[1].getPointAtLength(lines[1].getTotalLength());
        tip.setAttribute('transform', `translate(${x} ${y})`);
      }
      points.forEach(({ x, y }, i) => {
        pins[i].setAttribute('transform', `translate(${x} ${y})`);
        pins[i].classList.toggle('is-in', i <= progress);
      });
    });
    lastTime = winding ? time : 0;
    if (winding) frame = requestAnimationFrame(draw);
  };

  const requestDraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const move = (piece, offset) => {
    offsets.set(piece, offset);
    piece.style.translate = `${offset.x}px ${offset.y}px`;
    requestDraw();
  };

  const reset = () => {
    offsets.forEach((offset, piece) => { piece.style.translate = ''; });
    offsets.clear();
    settled = true; // a new layout is redrawn, not wound again
    build();
    requestDraw();
  };

  build();
  block.append(layer);

  const onLayoutChange = () => {
    if (block.isConnected) reset();
    else DESKTOP.removeEventListener('change', onLayoutChange);
  };
  DESKTOP.addEventListener('change', onLayoutChange);

  // fires once on observe, then whenever fonts, images or the window change a size
  const observer = new ResizeObserver(requestDraw);
  [block, ...block.querySelectorAll('.case-board-piece')].forEach((el) => observer.observe(el));

  const viewer = new IntersectionObserver((entries) => {
    entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
      seen.add(target);
      viewer.unobserve(target);
    });
    requestDraw();
  }, { threshold: 0.5 });
  block.querySelectorAll('.case-board-piece').forEach((piece) => viewer.observe(piece));

  return { getOffset, move };
}

/** With a mouse, any piece can be picked up and moved. A press that doesn't travel is a click. */
function enableDragging(block, { getOffset, move }) {
  let topmost = 1;

  block.addEventListener('pointerdown', (event) => {
    const piece = event.target.closest('.case-board-open')?.parentElement;
    if (!piece) return;
    delete piece.dataset.dragged;
    if (event.pointerType === 'touch' || event.button !== 0) return;

    const start = getOffset(piece);
    const board = block.getBoundingClientRect();
    const box = piece.getBoundingClientRect();
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    const onMove = ({ clientX, clientY }) => {
      const x = clientX - event.clientX;
      const y = clientY - event.clientY;
      if (!piece.dataset.dragged) {
        if (Math.hypot(x, y) < 5) return;
        topmost += 1;
        piece.style.zIndex = topmost;
        piece.dataset.dragged = true;
        piece.classList.add('is-held');
        piece.setPointerCapture(event.pointerId);
      }
      move(piece, {
        x: start.x + clamp(x, board.left - box.left, board.right - box.right),
        y: start.y + clamp(y, board.top - box.top, board.bottom - box.bottom),
      });
    };
    const onEnd = () => {
      piece.classList.remove('is-held');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  });
}

/** Opening a piece is loaded on the way to the first click, so the page doesn't pay for it. */
function enableOpening(block) {
  const base = `${window.hlx.codeBasePath}/blocks/case-board/examine`;
  const load = () => Promise.all([import('./examine.js'), loadCSS(`${base}.css`)]);
  block.addEventListener('pointerover', load, { once: true });
  block.addEventListener('focusin', load, { once: true });

  block.addEventListener('click', async (event) => {
    const piece = event.target.closest('.case-board-open')?.parentElement;
    // detail is 0 for a keyboard press, which is never the end of a drag
    if (!piece || (piece.dataset.dragged && event.detail)) return;
    const [{ default: examine }] = await load();
    examine(piece, [...block.querySelectorAll('.case-board-piece')]);
  });
}

/**
 * A pinboard of evidence joined by red thread.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  [...block.children].forEach((row) => {
    if (!row.textContent.trim() && !row.querySelector(IMAGE)) row.remove();
  });
  const rows = [...block.children];
  if (!rows.length) return;

  rows.forEach((row, i) => decoratePiece(row, i === 0));
  enableDragging(block, createThreads(block, readBoard(rows)));
  enableOpening(block);
}
