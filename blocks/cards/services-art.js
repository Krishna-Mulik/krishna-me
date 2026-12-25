// Redraws a card's authored image as rows of short ink dashes that part around the pointer.

const ROW = 5;
const STEP = 4;
const REACH = 46;
const PUSH = 18;

function sample(img, width, height) {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
  const { data } = ctx.getImageData(0, 0, width, height);
  const dashes = [];
  for (let y = 2; y < height; y += ROW) {
    for (let x = (y % 3); x < width; x += STEP) {
      const i = (y * width + Math.min(x, width - 1)) * 4;
      const light = (data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1) / 255;
      if (data[i + 3] > 100 && light < 0.94) {
        dashes.push({
          x, y, dx: 0, ink: 1 - light * 0.75,
        });
      }
    }
  }
  return dashes;
}

export default function drawArt(card, figure, img) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let dashes = [];
  let pointer = null;
  let frame = 0;

  const paint = () => {
    frame = 0;
    let moving = false;
    ctx.clearRect(0, 0, figure.clientWidth, figure.clientHeight);
    ctx.fillStyle = getComputedStyle(figure).color;
    dashes.forEach((dash) => {
      let goal = 0;
      if (pointer) {
        const x = dash.x - pointer.x;
        const near = 1 - Math.hypot(x, dash.y - pointer.y) / REACH;
        if (near > 0) goal = (x < 0 ? -1 : 1) * near * PUSH;
      }
      dash.dx += (goal - dash.dx) * 0.16;
      if (Math.abs(goal - dash.dx) > 0.1) moving = true;
      ctx.globalAlpha = dash.ink;
      ctx.fillRect(dash.x + dash.dx, dash.y, STEP - 1, 2);
    });
    if (moving) frame = requestAnimationFrame(paint);
  };

  const run = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = figure;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    dashes = sample(img, width, height);
    if (!dashes.length) return;
    if (!canvas.isConnected) figure.append(canvas);
    figure.classList.add('is-drawn');
    paint();
  };

  card.addEventListener('pointermove', (event) => {
    if (still.matches) return;
    const box = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    run();
  });
  card.addEventListener('pointerleave', () => {
    pointer = null;
    run();
  });

  const start = () => new ResizeObserver(resize).observe(figure);
  if (img.complete && img.naturalWidth) start();
  else img.addEventListener('load', start, { once: true });
}
