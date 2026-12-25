import drawArt from './services-art.js';

/* a tab across the top of each card: high on the left, stepped down on the right */
function createTab() {
  const tab = document.createElement('div');
  tab.className = 'cards-service-tab';
  tab.setAttribute('aria-hidden', 'true');
  tab.innerHTML = '<span></span><svg viewBox="0 0 28 16" width="28" height="16"><path class="fill" d="M0 .5C10 .5 16 15.5 28 15.5V16H0Z"/><path class="line" d="M0 .5C10 .5 16 15.5 28 15.5"/></svg><span></span>';
  return tab;
}

function wrap(className, ...children) {
  const el = document.createElement('div');
  el.className = className;
  el.append(...children);
  return el;
}

export default function decorateServices(list) {
  list.querySelectorAll(':scope > li').forEach((card) => {
    const figure = card.querySelector('.cards-card-image');
    const body = card.querySelector('.cards-card-body');
    if (!body) return;
    const heading = body.querySelector('h2, h3, h4');
    const links = [...body.querySelectorAll('a[href]')];
    const action = links.length && links[links.length - 1].closest('p');

    const parts = [createTab()];
    if (heading) parts.push(wrap('cards-service-title', heading));
    if (figure) parts.push(figure);
    parts.push(body);
    if (action) parts.push(wrap('cards-service-action', action));
    card.replaceChildren(...parts);

    const img = figure?.querySelector('img');
    if (img) drawArt(card, figure, img);
  });
}
