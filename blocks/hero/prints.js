// What is printed on every slab: one small shop's pages, as they were, as drawn in a design file,
// and as built. The words stay the same so the design is the only thing that changes.

export const INK = '#161616';
export const PAPER = '#f6f6f4';
export const QUIET = '#6d6d6b';
export const LINE = '#d8d8d5';
export const OLD = '"Times New Roman", Times, serif';
const NEW = 'geist, system-ui, sans-serif';

// block name, height on a page that is 1080 wide
export const BLOCKS = [['header', 92], ['hero', 610], ['cards', 452], ['columns', 336], ['footer', 118]];
export const PAGE = 1080;

export function canvas(w, h, draw) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const ctx = el.getContext('2d');
  draw(ctx, w, h);
  return el;
}

export function rect(ctx, x, y, w, h, fill, radius = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function text(ctx, words, x, y, size, {
  face = NEW, weight = 400, color = INK, align = 'left', leading = 1.4, track = 0,
} = {}) {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = `${track * size}px`;
  words.split('\n').forEach((line, i) => ctx.fillText(line, x, y + i * size * leading));
  ctx.letterSpacing = '0px';
}

/* fills the box with the picture and cuts off what is over, like object-fit: cover */
export function photo(ctx, img, x, y, w, h, radius = 0, shift = 0.5) {
  const scale = Math.max(w / img.width, h / img.height);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(
    img,
    x + (w - img.width * scale) * shift,
    y + (h - img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
  ctx.restore();
}

function pill(ctx, words, x, y, size, fill = INK, color = PAPER) {
  ctx.font = `500 ${size}px ${NEW}`;
  const w = ctx.measureText(words).width + size * 2.2;
  rect(ctx, x, y, w, size * 2.6, fill, size * 0.7);
  text(ctx, words, x + size * 1.1, y + size * 1.65, size, { weight: 500, color });
}

/* a raised grey button from another decade */
export function bevel(ctx, words, x, y, w, h, size) {
  rect(ctx, x, y, w, h, '#555');
  rect(ctx, x, y, w - 4, h - 4, '#fff');
  rect(ctx, x + 4, y + 4, w - 8, h - 8, '#bdbdbd');
  text(ctx, words, x + w / 2, y + h / 2 + size * 0.35, size, { face: OLD, weight: 700, align: 'center' });
}

const GOODS = [['bottle', 'Slim bottle', '$64'], ['jar', 'Storage jar', '$88'], ['cup', 'Pair of cups', '$42']];

const designed = {
  header(ctx, w, h) {
    text(ctx, 'Mitti', 48, h / 2 + 13, 38, { weight: 600, track: -0.04 });
    let right = w - 48;
    ['Visit', 'Journal', 'Studio', 'Shop'].forEach((item) => {
      text(ctx, item, right, h / 2 + 9, 25, { align: 'right', color: '#333' });
      right -= ctx.measureText(item).width + 40;
    });
  },
  hero(ctx, w, h, photos) {
    photo(ctx, photos.still, 0, 0, w, h, 0, 1);
    text(ctx, 'Stoneware\nfor long\ndinners', 52, 176, 108, { weight: 500, leading: 0.98, track: -0.05 });
    pill(ctx, 'See the new glazes', 52, h - 128, 28);
  },
  cards(ctx, w, h, photos) {
    GOODS.forEach(([name, label, price], i) => {
      const size = (w - 96 - 48) / 3;
      const x = 48 + i * (size + 24);
      photo(ctx, photos[name], x, 44, size, size - 18, 14);
      text(ctx, label, x, h - 48, 27, { weight: 500 });
      text(ctx, price, x + size, h - 48, 27, { align: 'right', color: QUIET });
    });
  },
  columns(ctx, w, h, photos) {
    photo(ctx, photos.bowl, 0, 0, w * 0.5, h);
    text(ctx, 'Thrown by hand,\nfired for two days', w * 0.5 + 52, 104, 44, { weight: 500, leading: 1.1, track: -0.03 });
    text(ctx, 'Every piece is made in our studio.\nNo two are quite the same.', w * 0.5 + 52, 218, 25, { color: QUIET, leading: 1.5 });
  },
  footer(ctx, w, h) {
    rect(ctx, 0, 0, w, h, INK);
    text(ctx, 'Mitti', 48, h / 2 + 11, 32, { weight: 600, color: PAPER, track: -0.04 });
    text(ctx, 'Open Tuesday to Sunday, 10 to 6', w - 48, h / 2 + 9, 25, { color: '#b5b5b3', align: 'right' });
  },
};

const crowded = {
  header(ctx, w, h) {
    rect(ctx, 0, 0, w, h, '#8a8a8a');
    text(ctx, '*** MITTI ***', 14, 58, 46, { face: OLD, weight: 700, color: '#fff' });
    ['HOME', 'SHOP', 'STUDIO', 'JOURNAL', 'VISIT', 'LINKS'].forEach((item, i) => {
      bevel(ctx, item, 392 + i * 114, 18, 110, 54, 20);
    });
  },
  hero(ctx, w, h, photos) {
    rect(ctx, 0, 0, w, h, '#cfcfcf');
    for (let i = -10; i < 40; i += 1) {
      ctx.save();
      ctx.translate(i * 44, 0);
      ctx.rotate(0.5);
      rect(ctx, 0, -300, 16, 1400, '#c2c2c2');
      ctx.restore();
    }
    rect(ctx, 20, 18, w - 40, 88, '#4a4a4a');
    text(ctx, 'WELCOME TO OUR ONLINE SHOP!!!', w / 2, 78, 52, {
      face: OLD, weight: 700, color: '#fff', align: 'center',
    });
    rect(ctx, 34, 130, 480, 306, '#333');
    photo(ctx, photos.still, 46, 142, 456, 282, 0, 1);
    text(ctx, 'Stoneware for long dinners', 540, 172, 41, { face: OLD, weight: 700 });
    ctx.fillRect(540, 184, 490, 4);
    text(ctx, 'See the new glazes! Best quality stoneware\nat best prices. We ship every day. Click on\nthe pictures below to see more pictures.\nAsk us about bulk orders and gift boxes.\nNew items are added to the shop weekly.', 540, 228, 26, { face: OLD, leading: 1.25 });
    ['CLICK HERE', 'NEW GLAZES', 'SPECIALS'].forEach((item, i) => bevel(ctx, item, 536 + i * 172, 372, 164, 66, 21));
    rect(ctx, 34, 458, w - 68, 126, '#fff');
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.strokeRect(38, 462, w - 76, 118);
    ctx.setLineDash([]);
    text(ctx, 'TODAY ONLY! FREE DELIVERY ON ALL CUPS', w / 2, 536, 40, { face: OLD, weight: 700, align: 'center' });
  },
  cards(ctx, w, h, photos) {
    rect(ctx, 0, 0, w, h, '#e2e2e2');
    GOODS.forEach(([name, label, price], i) => {
      const x = [14, 392, 716][i];
      const y = [16, 40, 12][i];
      const s = [350, 300, 348][i];
      rect(ctx, x, y, s, h - y - 14, '#fff');
      ctx.strokeStyle = '#666';
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 3, y + 3, s - 6, h - y - 20);
      photo(ctx, photos[name], x + 18, y + 18, s - 36, 216);
      text(ctx, label.toUpperCase(), x + s / 2, y + 278, 31, { face: OLD, weight: 700, align: 'center' });
      text(ctx, `ONLY ${price}!!`, x + s / 2, y + 318, 34, {
        face: OLD, weight: 700, align: 'center', color: '#555',
      });
      bevel(ctx, 'BUY NOW', x + s / 2 - 90, y + 332, 180, 52, 24);
    });
  },
  columns(ctx, w, h, photos) {
    rect(ctx, 0, 0, w, h, '#a9a9a9');
    text(ctx, 'Thrown by hand, fired for two days', 22, 50, 40, { face: OLD, weight: 700, color: '#fff' });
    photo(ctx, photos.bowl, w - 322, 18, 300, 220);
    text(ctx, 'Every piece is made in our studio. No two are quite the same. Our\nwheel is in the front room and our kiln is in the back room. Please do\nnot touch the kiln. Visitors are welcome on all days that we are open.\nCall before you come. Parking is behind the building near the gate.\nFor older news about the studio please see the page called old news.', 22, 98, 24, { face: OLD, leading: 1.3 });
    ['MAP', 'OLD NEWS', 'E-MAIL US', 'PRINT'].forEach((item, i) => bevel(ctx, item, 22 + i * 182, 262, 172, 56, 22));
  },
  footer(ctx, w, h) {
    rect(ctx, 0, 0, w, h, '#d6d6d6');
    text(ctx, 'Home | Shop | Studio | Journal | Visit | Links | Site map | Terms | Old site', w / 2, 46, 27, { face: OLD, align: 'center' });
    text(ctx, 'Best viewed at 1024 x 768. Open Tuesday to Sunday, 10 to 6.', w / 2, 88, 24, { face: OLD, align: 'center', color: '#444' });
  },
};

/* where a design file still has no picture */
const blank = canvas(900, 660, (ctx, w, h) => {
  rect(ctx, 0, 0, w, h, '#dcdcd9');
  ctx.strokeStyle = '#b4b4b1';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();
});
const blanks = Object.fromEntries(['still', 'bottle', 'jar', 'cup', 'bowl'].map((name) => [name, blank]));

/* a block as it is drawn in the design file, selected */
function drawn(ctx, w, h, name) {
  designed[name](ctx, w, h, blanks);
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => {
    rect(ctx, x - 26, y - 26, 52, 52, '#3a3a3a');
    rect(ctx, x - 17, y - 17, 34, 34, '#fff');
  });
}

/** the five blocks of the page in their three states */
export function printBlocks(photos) {
  return BLOCKS.map(([name, h]) => {
    const make = (draw) => canvas(PAGE, h, (ctx) => {
      rect(ctx, 0, 0, PAGE, h, PAPER);
      draw(ctx, PAGE, h, photos);
    });
    return {
      name,
      h,
      before: make(crowded[name]),
      design: make((ctx) => drawn(ctx, PAGE, h, name)),
      after: make(designed[name]),
    };
  });
}

/* the five blocks under each other */
function stacked(ctx, prints, look, x, y, w, gap) {
  const scale = w / PAGE;
  prints.reduce((top, print) => {
    ctx.drawImage(print[look], x, top, w, print.h * scale);
    return top + print.h * scale + gap;
  }, y);
}

// both windows show the page at the same size, so a block can be lifted straight out of them
export const WINDOW = {
  w: 3.4, h: 2.62, page: 0.37, x: 0.05, y: -0.12,
};

/**
 * The two places a build can start from: a design file, and the site as it is today.
 * @param {number} gap the space between blocks, in units
 */
export function printWindows(prints, gap) {
  const dot = 400;
  const [w, h] = [WINDOW.w * dot, WINDOW.h * dot];
  const wide = 3.6 * WINDOW.page * dot;
  const high = (PAGE / 3.6) ** -1 * prints.reduce((sum, print) => sum + print.h, 0);
  const left = w / 2 + WINDOW.x * dot - wide / 2;
  const top = h / 2 - WINDOW.y * dot - ((high + gap * 4) * WINDOW.page * dot) / 2;
  const make = (tone, bar, look, draw) => canvas(w, h, (ctx) => {
    rect(ctx, 0, 0, w, h, tone);
    rect(ctx, 0, 0, w, 92, bar);
    draw(ctx);
    stacked(ctx, prints, look, left, top, wide, gap * WINDOW.page * dot);
  });
  return [
    make('#c9c9c6', '#262626', 'design', (ctx) => {
      text(ctx, 'Figma file', 34, 61, 46, { weight: 500, color: '#fff', track: -0.02 });
      rect(ctx, 0, 92, 330, h - 92, '#333');
      text(ctx, 'Home', 34, 164, 34, { weight: 500, color: '#fff' });
      prints.forEach(({ name }, i) => {
        if (i < 2) rect(ctx, 18, 192 + i * 62, 294, 56, '#555', 10);
        const label = name[0].toUpperCase() + name.slice(1);
        text(ctx, label, 62, 231 + i * 62, 32, { color: i < 2 ? '#fff' : '#b9b9b9' });
      });
      rect(ctx, w - 270, 92, 270, h - 92, '#333');
      text(ctx, 'Aa', w - 232, 196, 88, { weight: 500, color: '#fff', track: -0.04 });
      ['#161616', '#6d6d6b', '#d8d8d5', '#f6f6f4'].forEach((tone, i) => {
        rect(ctx, w - 232 + (i % 2) * 104, 250 + Math.floor(i / 2) * 104, 86, 86, tone, 14);
      });
      [0, 1, 2, 3].forEach((i) => {
        rect(ctx, w - 232, 510 + i * 46, [190, 150, 190, 110][i], 10, '#666', 5);
      });
    }),
    make('#9d9d9d', '#dcdcda', 'before', (ctx) => {
      [0, 1, 2].forEach((i) => rect(ctx, 34 + i * 44, 34, 26, 26, '#a2a2a0', 13));
      rect(ctx, 190, 16, w - 230, 60, '#fff', 30);
      text(ctx, 'Current website', 224, 60, 40, { weight: 500, track: -0.02 });
      // the tiled wallpaper beside a page of fixed width
      for (let y = 112; y < h; y += 64) {
        for (let x = 20; x < w; x += 64) rect(ctx, x, y, 20, 20, '#8e8e8e', 10);
      }
    }),
  ];
}

/* the things that pile up on a page over the years */
export function printClutter() {
  const make = (w, h, draw) => ({ w, h, face: canvas(w, h, draw) });
  return [
    make(560, 380, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, '#efefef');
      rect(ctx, 0, 0, w, 62, '#3d3d3d');
      text(ctx, 'WAIT! DON\'T GO!', 22, 44, 34, { face: OLD, weight: 700, color: '#fff' });
      text(ctx, 'x', w - 40, 42, 40, { face: OLD, weight: 700, color: '#fff' });
      text(ctx, 'Join our mailing list', w / 2, 142, 48, { face: OLD, weight: 700, align: 'center' });
      rect(ctx, 50, 184, w - 100, 64, '#fff');
      ctx.strokeStyle = '#777';
      ctx.lineWidth = 4;
      ctx.strokeRect(50, 184, w - 100, 64);
      bevel(ctx, 'SIGN ME UP', w / 2 - 130, 276, 260, 72, 32);
    }),
    make(330, 330, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, '#1f1f1f');
      text(ctx, 'SALE', w / 2, 158, 110, {
        face: OLD, weight: 700, color: '#fff', align: 'center',
      });
      text(ctx, 'ENDS SOON', w / 2, 236, 48, {
        face: OLD, weight: 700, color: '#ccc', align: 'center',
      });
    }),
    make(900, 150, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, '#575757');
      text(ctx, 'This site uses cookies. Please read our\nnotice about cookies before you go on.', 24, 62, 34, { face: OLD, color: '#fff', leading: 1.3 });
      bevel(ctx, 'OK', w - 220, 38, 90, 74, 32);
      bevel(ctx, 'NO', w - 116, 38, 90, 74, 32);
    }),
    make(420, 150, (ctx, w, h) => {
      rect(ctx, 0, 0, w, h, '#fafafa');
      ctx.strokeStyle = '#444';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      text(ctx, 'Chat with us now!', w / 2, 92, 46, { face: OLD, weight: 700, align: 'center' });
    }),
  ];
}

const SHEETS = [
  ['Studio', 'The studio is open\nmost afternoons', 'bowl'],
  ['Journal', 'How a glaze\ngets its colour', 'jar'],
  ['Slim bottle', 'One stem is\nenough', 'bottle'],
  ['Visit', 'Come and see\nthe kiln', 'cup'],
  ['Gifts', 'Boxed, with a\nhandwritten note', 'still'],
];

/** five more pages of the same site: the old one in front, its redesign on the back */
function printSheets(photos) {
  const w = 540;
  const h = 846;
  return SHEETS.map(([name, title, shot], i) => ({
    before: canvas(w, h, (ctx) => {
      rect(ctx, 0, 0, w, h, ['#d2d2d2', '#bcbcbc', '#dedede', '#c6c6c6', '#d8d8d8'][i]);
      rect(ctx, 0, 0, w, 70, '#6e6e6e');
      text(ctx, '*** MITTI ***', 12, 48, 36, { face: OLD, weight: 700, color: '#fff' });
      bevel(ctx, 'HOME', 330, 12, 96, 44, 18);
      bevel(ctx, 'LINKS', 432, 12, 96, 44, 18);
      text(ctx, `${name.toUpperCase()}!!!`, w / 2, 134, 50, { face: OLD, weight: 700, align: 'center' });
      const left = i % 2;
      rect(ctx, left ? 14 : 284, 160, 242, 212, '#444');
      photo(ctx, photos[shot], left ? 22 : 292, 168, 226, 196, 0, 0.8);
      const lines = 'Welcome to this page of our\nweb site. Scroll down for\nmore. Prices may change.\nCall us for details or send\na fax. See also: links page\nand site map. Thank you for\nvisiting our web site today.';
      text(ctx, lines, left ? 270 : 14, 184, 20, { face: OLD, leading: 1.45 });
      [0, 1, 2, 3].forEach((n) => bevel(ctx, ['MORE', 'BACK', 'PRINT', 'MAP'][n], 14 + n * 130, 392, 122, 50, 20));
      [0, 1].forEach((n) => {
        rect(ctx, 14, 460 + n * 178, w - 28, 162, '#fff');
        text(ctx, `${lines}`.split('\n').slice(n, n + 5).join(' and also\n'), 28, 492 + n * 178, 21, { face: OLD, leading: 1.4 });
      });
    }),
    after: canvas(w, h, (ctx) => {
      rect(ctx, 0, 0, w, h, PAPER);
      text(ctx, 'Mitti', 32, 52, 25, { weight: 600, track: -0.04 });
      [0, 1, 2].forEach((n) => rect(ctx, w - 186 + n * 56, 42, 40, 5, '#8f8f8d', 2));
      if (i % 2) {
        text(ctx, title, 32, 150, 55, { weight: 500, leading: 1.02, track: -0.045 });
        photo(ctx, photos[shot], 32, 262, w - 64, 340, 12, 0.8);
      } else {
        photo(ctx, photos[shot], 0, 84, w, 380, 0, 0.8);
        text(ctx, title, 32, 544, 55, { weight: 500, leading: 1.02, track: -0.045 });
      }
      [0, 1, 2].forEach((n) => rect(ctx, 32, 654 + n * 24, [430, 390, 260][n], 7, '#bdbdba', 3));
      rect(ctx, 32, 752, 150, 48, INK, 12);
    }),
  }));
}

/**
 * All pages side by side on one print each, for the wall: how they were, and how they become.
 * The first is the page the other acts are about.
 */
export function printWall(photos, prints) {
  const [w, h] = [360, 564];
  const sheets = printSheets(photos);
  const make = (look) => canvas(w * (sheets.length + 1), h, (ctx) => {
    stacked(ctx, prints, look, 0, 0, w, 0);
    sheets.forEach((sheet, i) => ctx.drawImage(sheet[look], w * (i + 1), 0, w, h));
  });
  return { count: sheets.length + 1, before: make('before'), after: make('after') };
}
