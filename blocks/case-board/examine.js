import { createOptimizedPicture } from '../../scripts/aem.js';

const STILL = window.matchMedia('(prefers-reduced-motion: reduce)');
const GROW = { duration: 460, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

function element(tag, className, ...children) {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

function button(className, label, onClick) {
  const el = element('button', className, label);
  el.type = 'button';
  el.addEventListener('click', onClick);
  return el;
}

/** Copies authored text without its ids, which must stay unique on the page. */
function copyText(source, className) {
  const copy = element('div', className, ...source.cloneNode(true).childNodes);
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  return copy;
}

/** A two-sided copy of a piece: the photo or note in front, its letter behind. */
function createCard(piece) {
  const front = element('div', 'case-board-examine-face case-board-examine-front');
  const img = piece.querySelector('.case-board-photo img');
  const text = piece.querySelector('.case-board-text');
  const letter = piece.querySelector('.case-board-letter');
  if (img) front.append(createOptimizedPicture(img.src, img.alt, true, [{ width: '1200' }]));
  if (text) front.append(copyText(text, 'case-board-examine-text'));

  const card = element('div', 'case-board-examine-card', front);
  card.classList.toggle('is-note', !img);
  if (letter) {
    const back = element('div', 'case-board-examine-face case-board-examine-back', copyText(letter, 'case-board-examine-letter'));
    back.inert = true;
    card.append(back);
  }
  return card;
}

/** The transform that lays the open card exactly over its piece on the board. */
function fromBoard(card, piece) {
  const from = piece.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  const x = from.x + from.width / 2 - (to.x + to.width / 2);
  const y = from.y + from.height / 2 - (to.y + to.height / 2);
  return `translate(${x}px, ${y}px) scale(${from.width / to.width})`;
}

/**
 * Takes a piece off the board to read it up close and turn it over.
 * @param {Element} firstPiece The piece to open
 * @param {Element[]} pieces Every piece, in the order the thread runs
 */
export default function examine(firstPiece, pieces) {
  if (document.querySelector('.case-board-examine')) return;

  let piece;
  let card;
  let turns = 0;
  let closing = false;

  const dialog = element('dialog', 'case-board-examine');
  const stage = element('div', 'case-board-examine-stage');

  /** Settles the card on a side: even turns show the front, odd the back. */
  const turnTo = (value) => {
    const back = card.querySelector('.case-board-examine-back');
    if (!back) return;
    turns = value;
    card.style.rotate = `y ${turns * 180}deg`;
    back.inert = turns % 2 === 0;
    card.querySelector('.case-board-examine-front').inert = turns % 2 !== 0;
  };
  // always onwards, so the card never spins back the way it came
  const turnOver = () => turnTo(turns + 1);
  const flip = button('button primary', 'Turn over', turnOver);

  // the card follows the mouse or finger, then settles on the nearer side
  let dragged = false;
  stage.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (flip.hidden || event.button !== 0) return;
    const { clientX: startX, pointerId } = event;
    const { width } = stage.getBoundingClientRect();
    let angle = turns * 180;

    const onMove = (move) => {
      const x = move.clientX - startX;
      if (!dragged) {
        if (Math.abs(x) < 6) return;
        dragged = true;
        stage.setPointerCapture(pointerId);
        card.classList.add('is-held');
      }
      // half the card's width is half a turn
      angle = turns * 180 + (x / width) * 360;
      card.style.rotate = `y ${angle}deg`;
    };
    const onEnd = () => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onEnd);
      stage.removeEventListener('pointercancel', onEnd);
      if (!dragged) return;
      card.classList.remove('is-held');
      // a short, deliberate swipe is enough to turn it
      const travel = angle / 180 - turns;
      const steps = Math.abs(travel) > 0.25 ? Math.max(1, Math.round(Math.abs(travel))) : 0;
      turnTo(turns + Math.sign(travel) * steps);
    };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onEnd);
    stage.addEventListener('pointercancel', onEnd);
  });

  const show = (nextPiece) => {
    piece?.classList.remove('is-open');
    piece = nextPiece;
    piece.classList.add('is-open');
    turns = 0;
    card = createCard(piece);
    stage.replaceChildren(card);
    dialog.scrollTop = 0;
    flip.hidden = !card.querySelector('.case-board-examine-back');
    dialog.setAttribute('aria-label', piece.querySelector('.case-board-open').getAttribute('aria-label').replace(/^Open /, ''));
  };

  const close = async () => {
    if (closing) return;
    closing = true;
    dialog.classList.add('is-closing');
    if (!STILL.matches) {
      // put it back the right way up
      if (turns % 2) turnTo(turns + 1);
      await stage.animate([{}, { transform: fromBoard(stage, piece) }], { ...GROW, duration: 320, fill: 'forwards' }).finished;
    }
    piece.classList.remove('is-open');
    dialog.close();
    dialog.remove();
    piece.querySelector('.case-board-open').focus({ preventScroll: true });
  };

  const next = button('button secondary', 'Next piece', () => {
    show(pieces[(pieces.indexOf(piece) + 1) % pieces.length]);
    if (!STILL.matches) stage.animate([{ opacity: 0, translate: '24px 0' }, {}], { ...GROW, duration: 280 });
  });
  const exit = button('case-board-examine-close', '', close);
  exit.setAttribute('aria-label', 'Close');

  const controls = element('div', 'case-board-examine-controls', flip);
  if (pieces.length > 1) controls.append(next);
  dialog.append(stage, controls, exit);

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', ({ target, detail }) => {
    // the click that ends a drag is not a second turn (detail is 0 for the keyboard)
    if (dragged && detail) dragged = false;
    else if (target === dialog) close();
    // a click on the paper turns it over, unless it was a link
    else if (stage.contains(target) && !target.closest('a')) turnOver();
  });

  show(firstPiece);
  document.body.append(dialog);
  dialog.showModal();
  (flip.hidden ? exit : flip).focus({ focusVisible: false });
  if (!STILL.matches) stage.animate([{ transform: fromBoard(stage, piece) }, {}], GROW);
}
