import { createOptimizedPicture } from '../../scripts/aem.js';
import decorateServices from './services.js';

export default function decorate(block) {
  /* change to ul, li */
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      // a picture on the site, a bare img on local test pages
      if (div.querySelector('picture, img:not(.icon img)') && !div.textContent.trim()) div.className = 'cards-card-image';
      else div.className = 'cards-card-body';
    });
    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => {
    const picture = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    // layout view finds the authored image by these
    [...img.attributes].filter((a) => a.name.startsWith('data-'))
      .forEach((a) => picture.querySelector('img').setAttribute(a.name, a.value));
    img.closest('picture').replaceWith(picture);
  });
  block.replaceChildren(ul);
  if (block.classList.contains('services')) decorateServices(ul);
}
