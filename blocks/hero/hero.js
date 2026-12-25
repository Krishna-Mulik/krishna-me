// Hero: a headline on the left that changes with the act playing on the right. One clock runs both.

// the icon in a row picks its act (its place in stage.js) and its length in seconds
const ACTS = {
  eye: [0, 7.6],
  lightning: [1, 8.8],
  'plugs-connected': [2, 11.4],
  search: [3, 11.8],
};

function element(tag, className, ...children) {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

/**
 * A row with a known icon is an act: the icon and its short name in one cell, the headline and
 * one line of text in the other. A list in that cell holds the keywords the act shows as it plays.
 *  Anything else, such as the button, stays put under the headline.
 */
function readRows(block) {
  const rest = element('div', 'hero-rest');
  const items = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    const name = Object.keys(ACTS).find((key) => row.querySelector(`.icon-${key}`));
    if (!name) {
      cells.forEach((cell) => rest.append(...cell.childNodes));
      return;
    }
    const [act, length] = ACTS[name];
    const label = cells.find((cell) => cell.querySelector(`.icon-${name}`));
    const keywords = [...row.querySelectorAll('li')].map((li) => li.textContent.trim());
    items.push({
      item: element('li', 'hero-item', label),
      words: element('div', 'hero-words', ...cells.filter((cell) => cell !== label)),
      act,
      length,
      keywords,
    });
  });
  return { rest, items };
}

/**
 * Lets the words of a headline rise into place one after another. The headline itself is left as
 * the author wrote it: a copy is laid over it, word by word, and goes when all are in place.
 */
function riseIn(words) {
  const heading = words.querySelector('h1, h2, h3');
  words.querySelector('.hero-rising')?.remove();
  if (!heading || document.activeElement?.isContentEditable) return;
  const box = words.getBoundingClientRect();
  const copy = element('div', 'hero-rising');
  copy.setAttribute('aria-hidden', 'true');
  const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    const { currentNode: node } = texts;
    [...node.data.matchAll(/\S+/g)].forEach(({ 0: word, index }) => {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const {
        left, top, width, height,
      } = range.getBoundingClientRect();
      const frame = element('span', '', element('span', '', word));
      frame.style.cssText = `left:${left - box.left}px;top:${top - box.top}px;width:${width}px;height:${height}px;line-height:${height}px`;
      copy.append(frame);
    });
  }
  words.append(copy);
  const step = 60;
  const duration = 780;
  const spans = [...copy.children].map(({ firstChild }, i) => firstChild.animate(
    [{ translate: '0 105%', rotate: '6deg' }, { translate: '0 0', rotate: '0deg' }],
    {
      duration, delay: 140 + i * step, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)', fill: 'backwards',
    },
  ));
  const total = 140 + spans.length * step + duration;
  const rest = heading.animate([{ opacity: 0 }, { opacity: 0 }], total);
  rest.onfinish = () => copy.remove();
  words.querySelectorAll('p').forEach((p) => p.animate(
    [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }],
    {
      duration: 700, delay: 160 + spans.length * step, easing: 'ease-out', fill: 'backwards',
    },
  ));
}

export default async function decorate(block) {
  const { rest, items } = readRows(block);
  if (!items.length) {
    block.replaceChildren(rest);
    return;
  }

  const list = element('ul', 'hero-list', ...items.map(({ item }) => item));
  const words = element('div', 'hero-headlines', ...items.map((entry) => entry.words));
  const stage = element('div', 'hero-stage');
  const toggle = element('button', 'hero-toggle');
  toggle.type = 'button';
  stage.append(toggle);

  let index = 0;
  let playing = true;
  let t = 0;
  let picture = null;
  let seen = true;
  let frame = 0;
  let last = 0;

  const paint = (dt = 0) => {
    const { act, length, item } = items[index];
    picture?.render(act, t, dt);
    item.style.setProperty('--hero-progress', t / length);
  };

  const tick = (now) => {
    frame = 0;
    if (!block.isConnected) return;
    const passed = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    t += passed;
    if (t >= items[index].length) {
      // eslint-disable-next-line no-use-before-define
      select((index + 1) % items.length);
    }
    paint(passed);
    // eslint-disable-next-line no-use-before-define
    run();
  };

  const run = () => {
    if (frame || !playing || !seen || !picture || document.hidden) return;
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };

  function select(next) {
    index = next;
    t = 0;
    items.forEach((entry, i) => {
      entry.item.classList.toggle('is-active', i === index);
      entry.words.classList.toggle('is-active', i === index);
    });
    if (block.isConnected) riseIn(items[index].words);
  }

  const setPlaying = (value) => {
    playing = value;
    toggle.classList.toggle('is-paused', !playing);
    toggle.textContent = playing ? '' : 'Play';
    toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
    if (playing) run();
    else stop();
  };

  items.forEach(({ item }, i) => {
    const button = element('button', 'hero-pick');
    button.type = 'button';
    button.setAttribute('aria-label', `Show: ${item.textContent.trim() || `part ${i + 1}`}`);
    button.addEventListener('click', () => {
      stop();
      select(i);
      setPlaying(true);
    });
    item.append(button);
  });

  toggle.addEventListener('click', () => {
    if (!playing && t >= items[index].length) t = 0;
    setPlaying(!playing);
  });

  block.replaceChildren(words, rest, list, stage);
  // the first headline is there at once: it is what the page's loading time is measured by
  items[0].item.classList.add('is-active');
  items[0].words.classList.add('is-active');
  setPlaying(playing);

  const start = async () => {
    try {
      const { default: createStage } = await import('./stage.js');
      const keywords = [];
      items.forEach((entry) => { keywords[entry.act] = entry.keywords; });
      picture = await createStage(stage, keywords);
    } catch (error) {
      // no WebGL: the headlines stand on their own
      block.classList.add('is-flat');
      return;
    }
    block.classList.add('is-ready');
    new ResizeObserver(() => {
      picture.fit();
      paint();
    }).observe(stage);
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) run();
      else stop();
    }).observe(stage);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else run();
    });
    // the view follows the mouse a little
    block.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
      if (pointerType !== 'mouse') return;
      const { innerWidth, innerHeight } = window;
      const x = (clientX / innerWidth) * 2 - 1;
      picture.point(x, (clientY / innerHeight) * 2 - 1);
    });
    paint();
    run();
  };

  // three.js is large: fetch it only once the words are on screen
  const later = () => (window.requestIdleCallback || setTimeout)(start);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
