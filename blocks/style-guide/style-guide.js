/*
 * Dev-only specimen block for /drafts/style-guide. Kept off the site by .hlxignore.
 * Author a one-cell block whose text names the specimen: swatches, values, icons or card.
 */
import { decorateIcons } from '../../scripts/aem.js';
import { decorateIconMasks } from '../../scripts/scripts.js';

const SWATCHES = [
  ['--shyam-950', 'Black', 'Page, text on white'],
  ['--shyam-900', 'Shyam 900', 'Cards on dark'],
  ['--shyam-800', 'Shyam 800', 'Hover on dark'],
  ['--paper', 'White', 'Light bands, text on black'],
  ['--tilak', 'Tilak', 'The one accent'],
  ['--icon-peacock', 'Peacock', 'Authoring icons'],
  ['--icon-emerald', 'Emerald', 'Performance icons'],
  ['--icon-teal', 'Teal', 'Code and integration icons'],
  ['--icon-lotus', 'Lotus', 'Speed icons'],
  ['--good-color', 'Good', 'Passing values'],
  ['--bad-color', 'Bad', 'Failing values'],
];

const VALUES = [
  ['100', 'Lighthouse performance'],
  ['0.8 s', 'Largest contentful paint'],
  ['0', 'Layout shift'],
];

const ICONS = [
  ['lightning', 'Fast pages'],
  ['gauge', 'Lighthouse score'],
  ['chart-line-up', 'Conversion lift'],
  ['file-doc', 'Edit in Word or Docs'],
  ['code', 'Custom blocks'],
  ['plugs-connected', 'Integrations'],
  ['check', 'Passed'],
  ['timer', 'Launch in weeks'],
  ['stack', 'Block library'],
  ['eye', 'Design review'],
  ['envelope-simple', 'Email us'],
  ['github-logo', 'GitHub'],
  ['linkedin-logo', 'LinkedIn'],
  ['arrow-up-right', 'External link'],
  ['search', 'Search'],
  ['list', 'Menu'],
];

const icon = (name) => `<span class="icon icon-${name}"></span>`;

const RENDER = {
  swatches: () => `<ul class="style-guide-swatches">${SWATCHES.map(([token, name, use]) => `
    <li><span class="style-guide-chip" style="background: var(${token})"></span>
    <b>${name}</b><code>${token}</code>${use}</li>`).join('')}</ul>`,
  values: () => `<ul class="style-guide-values">${VALUES.map(([value, label]) => `
    <li><strong>${value}</strong>${label}</li>`).join('')}</ul>`,
  icons: () => `<ul class="style-guide-icons">${ICONS.map(([name, label]) => `
    <li>${icon(name)}${label}</li>`).join('')}</ul>`,
  card: () => `<div class="style-guide-card">${icon('gauge')}
    <h3>Performance audit</h3>
    <p>We profile your current pages and show what stands between them and a score of 100.</p></div>`,
};

export default function decorate(block) {
  const kind = block.textContent.trim().toLowerCase();
  const render = RENDER[kind];
  if (!render) return;
  block.innerHTML = render();
  decorateIcons(block);
  decorateIconMasks(block);
}
