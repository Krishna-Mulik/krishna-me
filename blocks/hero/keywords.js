// Large words in the scene. Every letter is its own piece, so a word can be set letter by letter.
import {
  Group, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture,
} from './vendor/three.min.js';

const DOT = 200; // pixels per unit of type size
const TALL = 1.3; // height of the print, in type sizes
const FONT = `500 ${DOT}px geist, system-ui, sans-serif`;
const TRACK = `${DOT * -0.045}px`;
const INK = 0xf6f6f4;

/* how far something has come after `t` seconds; quick at first, and never past its place */
const settle = (t, speed = 9) => (t <= 0 ? 0 : 1 - (1 + speed * t) * Math.exp(-speed * t));

const pen = (width) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = DOT * TALL;
  const ctx = canvas.getContext('2d');
  ctx.font = FONT;
  ctx.letterSpacing = TRACK;
  ctx.fillStyle = '#fff';
  return ctx;
};

const ghostly = (map) => new MeshBasicMaterial({
  map, color: INK, transparent: true, opacity: 0, depthWrite: false,
});

/* pieces come up from below one after another, and leave upwards together */
function mover(group, pieces) {
  let on = false;
  let age = 9;
  group.visible = false;
  return {
    object: group,
    /** @param {boolean} next show or hide @param {number} dt 0 shows the result at once */
    show(next, dt) {
      if (next !== on) {
        on = next;
        age = 0;
      }
      age = dt ? age + dt : 9;
      pieces.forEach(({ mesh, size }, i) => {
        const { position, rotation, material } = mesh;
        const p = on ? settle(age - i * 0.045) : settle(age, 16);
        position.y = on ? (p - 1) * size * 0.75 : p * size * 0.35;
        rotation.x = on ? (1 - p) * -1.25 : 0;
        material.opacity = on ? Math.min(1, p * 1.5) : 1 - p;
      });
      group.visible = on || age < 0.7;
    },
  };
}

/** a word whose left end is at the origin of its group */
export function createWord(words, size) {
  const ruler = pen(8);
  const ends = [...words].map((_, i) => ruler.measureText(words.slice(0, i + 1)).width);
  // tight spacing would cut the last letter
  ends[ends.length - 1] += DOT * 0.08;
  const width = Math.ceil(ends[ends.length - 1]);
  const ctx = pen(width);
  ctx.fillText(words, 0, DOT);
  const map = new CanvasTexture(ctx.canvas);
  map.anisotropy = 8;
  const group = new Group();
  const pieces = ends.map((to, i) => {
    const from = i ? ends[i - 1] : 0;
    const shape = new PlaneGeometry(((to - from) / DOT) * size, TALL * size);
    const { uv } = shape.attributes;
    for (let n = 0; n < uv.count; n += 1) uv.setX(n, (uv.getX(n) ? to : from) / width);
    const mesh = new Mesh(shape, ghostly(map));
    mesh.position.x = ((from + to) / 2 / DOT) * size;
    group.add(mesh);
    return { mesh, size };
  });
  return Object.assign(mover(group, pieces), { map, width: (width / DOT) * size });
}

/** a number whose digits roll like the ones of a counter */
export function createCounter(digits, size) {
  const one = pen(8).measureText('0').width;
  const ctx = pen(Math.ceil(one * digits));
  const { canvas } = ctx;
  const map = new CanvasTexture(canvas);
  map.anisotropy = 8;
  const width = (canvas.width / DOT) * size;
  const mesh = new Mesh(new PlaneGeometry(width, TALL * size), ghostly(map));
  mesh.position.x = width / 2;
  const group = new Group().add(mesh);
  let shown = -1;
  const count = (value) => {
    if (Math.abs(value - shown) < 0.004) return;
    shown = value;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < digits; i += 1) {
      const unit = 10 ** i;
      const at = value / unit;
      const whole = Math.floor(at + 1e-6);
      // a digit only turns while all digits after it go from 9 to 0
      const rest = i ? Math.max(0, (value % unit) - (unit - 1)) : value - whole;
      const x = canvas.width - (i + 1) * one;
      [[whole, -rest], [whole + 1, 1 - rest]].forEach(([n, y]) => {
        if ((i && !n) || Math.abs(y) > 0.98) return;
        ctx.globalAlpha = 1 - Math.abs(y);
        const digit = `${n % 10}`;
        ctx.fillText(digit, x + (one - ctx.measureText(digit).width) / 2, DOT + y * DOT);
      });
    }
    ctx.globalAlpha = 1;
    map.needsUpdate = true;
  };
  count(0);
  return Object.assign(mover(group, [{ mesh, size }]), { map, width, count });
}
