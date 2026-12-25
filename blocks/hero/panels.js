// The parts that work: what a visitor uses on the site, and where people find it. Each one is
// drawn for a given second, so it always shows the same thing at the same moment of its act.
import {
  INK, PAPER, QUIET, LINE, OLD, canvas, rect, text, photo, bevel,
} from './prints.js';

const DOT = 300; // pixels per unit
const SOFT = '#e9e9e6';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t, from, length = 0.4) => {
  const v = clamp((t - from) / length);
  return 1 - (1 - v) ** 3;
};

/**
 * A print that changes. It is only drawn again while one of its `busy` spans runs.
 * @returns {{ el: HTMLCanvasElement, show: function(number): boolean }}
 */
function live(w, h, busy, draw) {
  const el = canvas(w * DOT, h * DOT, () => {});
  const ctx = el.getContext('2d');
  let shown = null;
  const show = (t) => {
    const time = busy.reduce((at, [from, to]) => (t < from ? at : Math.min(t, to)), 0);
    if (time === shown) return false;
    shown = time;
    rect(ctx, 0, 0, el.width, el.height, PAPER);
    draw(ctx, el.width, el.height, time);
    return true;
  };
  show(0);
  return { el, show };
}

/* draws with less ink and a little lower, for things that are on their way in */
function arriving(ctx, amount, draw) {
  if (!amount) return;
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.translate(0, (1 - amount) * 16);
  draw();
  ctx.restore();
}

/* a number rolls from one value to the next */
function roll(ctx, from, to, amount, x, y, size, options) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - size * 4, y - size * 0.95, size * 8, size * 1.25);
  ctx.clip();
  if (amount < 1) text(ctx, from, x, y - amount * size * 1.25, size, options);
  if (amount > 0) text(ctx, to, x, y + (1 - amount) * size * 1.25, size, options);
  ctx.restore();
}

function tick(ctx, x, y, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + size * 0.32, y + size * 0.32);
  ctx.lineTo(x + size, y - size * 0.42);
  ctx.stroke();
}

function glass(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.28;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.moveTo(x + r * 0.75, y + r * 0.75);
  ctx.lineTo(x + r * 1.5, y + r * 1.5);
  ctx.stroke();
}

const dated = (w, h, title, draw) => canvas(w * DOT, h * DOT, (ctx, cw, ch) => {
  rect(ctx, 0, 0, cw, ch, '#cdcdcd');
  rect(ctx, 0, 0, cw, 104, '#565656');
  text(ctx, title, 28, 72, 56, { face: OLD, weight: 700, color: '#fff' });
  draw(ctx, cw, ch);
});

/** the working parts of the site: the old one, and the new one in use */
export function printTools(photos) {
  const find = [3.3, 2.7];
  const book = [2.7, 3.2];
  const cart = [3.3, 1.9];
  const word = 'bottle';
  const found = [['bottle', 'Slim bottle', '$64'], ['still', 'Bottle and jar set', '$140'],
    ['cup', 'Bottle with two cups', '$98']];

  return [
    {
      size: find,
      before: dated(...find, 'SEARCH THIS SITE', (ctx, w) => {
        rect(ctx, 28, 150, w - 230, 92, '#fff');
        bevel(ctx, 'GO!', w - 184, 150, 156, 92, 46);
        text(ctx, 'Search tips: use one word only.\nResults may take some time.\n\nPopular searches:\npots, cups, vase, old catalogue', 28, 330, 46, { face: OLD, leading: 1.4 });
      }),
      after: live(...find, [[6.6, 8.6]], (ctx, w, h, t) => {
        rect(ctx, 36, 36, w - 72, 116, SOFT, 26);
        glass(ctx, 92, 90, 19, QUIET);
        const typed = word.slice(0, Math.floor(clamp((t - 6.6) / 0.8) * word.length));
        text(ctx, typed || 'Search the shop', 146, 109, 44, { color: typed ? INK : QUIET });
        if (typed) rect(ctx, 152 + ctx.measureText(typed).width, 68, 4, 52, INK);
        found.forEach(([shot, name, price], i) => {
          arriving(ctx, ease(t, 7.5 + i * 0.12, 0.5), () => {
            const y = 188 + i * 196;
            photo(ctx, photos[shot], 36, y, 200, 172, 18, 0.9);
            text(ctx, name, 272, y + 98, 42, { weight: 500, track: -0.02 });
            text(ctx, price, w - 40, y + 98, 40, { color: QUIET, align: 'right' });
          });
        });
      }),
    },
    {
      size: book,
      before: dated(...book, 'BOOK A VISIT', (ctx, w) => {
        ['Name', 'Phone', 'Fax', 'Date'].forEach((name, i) => {
          text(ctx, `${name}:`, 28, 212 + i * 128, 48, { face: OLD, weight: 700 });
          rect(ctx, 210, 156 + i * 128, w - 240, 82, '#fff');
        });
        bevel(ctx, 'SEND', 28, 700, 240, 96, 46);
        bevel(ctx, 'CLEAR', 290, 700, 240, 96, 46);
        text(ctx, 'We will call you back.', 28, 872, 42, { face: OLD });
      }),
      after: live(...book, [[7.9, 9.3]], (ctx, w, h, t) => {
        text(ctx, 'Visit the studio', 40, 92, 54, { weight: 500, track: -0.035 });
        text(ctx, 'March', 40, 158, 36, { color: QUIET });
        const step = (w - 80) / 7;
        for (let day = 1; day <= 31; day += 1) {
          const col = (day + 5) % 7;
          const row = Math.floor((day + 5) / 7);
          const x = 40 + (col + 0.5) * step;
          const y = 226 + row * 90;
          const chosen = day === 14 ? ease(t, 7.9, 0.3) : 0;
          const r = 40 * chosen;
          if (chosen) rect(ctx, x - r, y - r, r * 2, r * 2, INK, 22);
          let color = col === 0 ? '#bbbbb8' : INK; // closed on Mondays
          if (chosen > 0.5) color = PAPER;
          text(ctx, `${day}`, x, y + 12, 33, { align: 'center', color });
        }
        const done = ease(t, 8.8, 0.45);
        rect(ctx, 40, h - 152, w - 80, 112, INK, 26);
        ctx.save();
        ctx.beginPath();
        ctx.rect(40, h - 152, w - 80, 112);
        ctx.clip();
        text(ctx, 'Book this day', w / 2, h - 82 - done * 112, 40, {
          weight: 500, color: PAPER, align: 'center',
        });
        text(ctx, 'Booked for 14 March', w / 2 + 30, h - 82 + (1 - done) * 112, 40, {
          weight: 500, color: PAPER, align: 'center',
        });
        tick(ctx, w / 2 - 206, h - 96 + (1 - done) * 112, 32, PAPER);
        ctx.restore();
      }),
    },
    {
      size: cart,
      before: dated(...cart, 'YOUR CART', (ctx, w, h) => {
        rect(ctx, 28, 140, w - 56, 200, '#fff');
        text(ctx, 'PAIR OF CUPS ... $42 ... QTY 1\nTo change quantity, e-mail us', 52, 220, 48, { face: OLD, leading: 1.5 });
        bevel(ctx, 'RECALCULATE', 28, h - 180, 440, 110, 48);
        bevel(ctx, 'ORDER FORM', 492, h - 180, 440, 110, 48);
      }),
      after: live(...cart, [[9.4, 10]], (ctx, w, h, t) => {
        const more = ease(t, 9.5, 0.45);
        photo(ctx, photos.cup, 36, 36, 330, 300, 20);
        text(ctx, 'Pair of cups', 404, 98, 50, { weight: 500, track: -0.03 });
        rect(ctx, 404, 210, 300, 104, SOFT, 26);
        const press = Math.sin(clamp((t - 9.4) / 0.35) * Math.PI);
        if (press > 0.01) rect(ctx, 604, 210, 100, 104, `rgb(22 22 22 / ${press * 0.22})`, 26);
        rect(ctx, 440, 259, 30, 6, INK);
        rect(ctx, 639, 259, 30, 6, INK);
        rect(ctx, 651, 247, 6, 30, INK);
        roll(ctx, '1', '2', more, 554, 278, 46, { weight: 500, align: 'center' });
        text(ctx, 'Total', 36, h - 82, 40, { color: QUIET });
        roll(ctx, '$42', '$84', more, 152, h - 80, 52, { weight: 500 });
        rect(ctx, w - 356, h - 152, 320, 112, INK, 26);
        text(ctx, 'Check out', w - 196, h - 82, 40, { weight: 500, color: PAPER, align: 'center' });
      }),
    },
  ];
}

export const PANEL = [3.3, 2.7];
export const ROW = [2.94, 0.4];
export const SOURCE = [2.94, 0.56];

const heading = (ctx, name, about) => {
  text(ctx, name, 40, 88, 52, { weight: 500, track: -0.035 });
  const { width } = ctx.measureText(name);
  text(ctx, about, 40 + width + 18, 88, 36, { color: QUIET });
};

/** the three places where a page is judged */
export function printPanels(photos) {
  // the limits are the ones Google publishes for a good score
  const vitals = [['LCP', 'under 2.5 s'], ['INP', 'under 200 ms'], ['CLS', 'under 0.1']];
  const answer = ['Mitti makes stoneware by hand', 'and fires it for two days. The', 'studio is open Tuesday to Sunday.'];
  const letters = answer.join('').length;

  return {
    speed: live(...PANEL, [[0.7, 3]], (ctx, w, h, t) => {
      heading(ctx, 'Performance', 'PageSpeed');
      const full = ease(t, 0.7, 1.5);
      const [x, y, r] = [216, 470, 158];
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.strokeStyle = LINE;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (full) {
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + full * Math.PI * 2);
        ctx.stroke();
      }
      arriving(ctx, ease(t, 1.7, 0.45), () => text(ctx, '100', x, y + 38, 112, {
        weight: 500, align: 'center', track: -0.05,
      }));
      vitals.forEach(([name, limit], i) => {
        const top = 262 + i * 172;
        const left = 446;
        const wide = w - left - 40;
        text(ctx, name, left, top, 44, { weight: 500 });
        text(ctx, limit, w - 40, top, 34, { color: QUIET, align: 'right' });
        // good, to improve, poor
        ['#8a8a87', '#c2c2bf', '#dededb'].forEach((tone, n) => {
          rect(ctx, left + (n * wide) / 3, top + 34, wide / 3 - 8, 16, tone, 8);
        });
        const at = 0.92 - 0.8 * ease(t, 1 + i * 0.2, 1.1);
        rect(ctx, left + at * wide - 20, top + 22, 40, 40, PAPER, 20);
        rect(ctx, left + at * wide - 15, top + 27, 30, 30, INK, 15);
      });
    }),
    search: canvas(PANEL[0] * DOT, PANEL[1] * DOT, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, SOFT);
      heading(ctx, 'SEO', 'Search results');
      rect(ctx, 40, 122, w - 80, 104, '#fff', 52);
      glass(ctx, 96, 170, 17, QUIET);
      text(ctx, 'stoneware for long dinners', 146, 188, 40);
    }),
    // whoever else is on the page of results stays unnamed
    rows: [0, 1, 2, 3].map((i) => canvas(ROW[0] * DOT, ROW[1] * DOT, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, i ? '#d9d9d6' : '#fff');
      if (i) {
        rect(ctx, 32, 36, [330, 410, 280][i - 1], 16, '#a6a6a3', 8);
        rect(ctx, 32, 72, [610, 520, 640][i - 1], 12, '#bdbdba', 6);
        return;
      }
      photo(ctx, photos.still, 0, 0, 150, h, 0, 0.88);
      text(ctx, 'Mitti, stoneware for long dinners', 178, 54, 36, { weight: 500, track: -0.02 });
      text(ctx, 'Thrown by hand. From $42, in stock', 178, 96, 29, { color: QUIET });
    })),
    answer: live(...PANEL, [[6.9, 9]], (ctx, w, h, t) => {
      heading(ctx, 'GEO', 'AI answers');
      rect(ctx, 176, 128, w - 216, 104, INK, 40);
      text(ctx, 'Who makes good dinner stoneware?', w - 76, 193, 38, { color: PAPER, align: 'right' });
      let left = Math.floor(clamp((t - 7.1) / 1.4) * letters);
      answer.forEach((line, i) => {
        text(ctx, line.slice(0, Math.max(0, left)), 44, 324 + i * 66, 46, { track: -0.015 });
        left -= line.length;
      });
    }),
    source: canvas(SOURCE[0] * DOT, SOURCE[1] * DOT, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, '#fff');
      photo(ctx, photos.bowl, 0, 0, 210, h);
      text(ctx, 'Source', 244, 66, 32, { color: QUIET });
      text(ctx, 'Mitti, thrown by hand', 244, 118, 42, { weight: 500, track: -0.025 });
    }),
  };
}
