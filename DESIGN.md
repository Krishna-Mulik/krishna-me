# shyam design system

shyam builds Adobe Edge Delivery Services sites. The name comes from Shyamsundar. The palette is black and white, like the references, with one tilak gold accent.

Settled choices. Don't ask again; change them here if they change.

| Decision | Choice |
| --- | --- |
| Look | Own system. References: vizcom.com (large medium-weight headlines, one strong accent, real product as the hero picture) and fumadocs.dev (quiet motion, mono for values, hairlines). Take decisions from them, not layouts. |
| Typeface | Geist (variable, one file) for everything; Geist Mono for code and measured values. Self-hosted in `/fonts`. |
| Icons | Phosphor, regular weight, SVGs in `/icons`. Add new ones from `@phosphor-icons/core` `assets/regular/`. |
| Theme | Black and white. Neutral black (no blue or warm cast) is the page; `light` sections are white bands. Greys are neutral too. |
| Motion | Quiet. Colour on hover (160ms), 1px on press, a critically damped spring (`--ease-spring`) for things that open. No scroll-triggered animation, parallax or auto-play. One exception: the red thread in `case-board` winds itself once, as far as the visitor has scrolled. It is a line being drawn with nothing else moving, so it also runs when reduced motion is on. |

All tokens live at the top of `styles/styles.css`. Preview everything at `/drafts/style-guide` (`content/drafts/style-guide.html`, served by `aem up`, kept off the site by `.hlxignore`).

## Colour

| Token | Use |
| --- | --- |
| `--shyam-950` | Black: the page, and text on white. |
| `--shyam-900`, `--shyam-800` | Cards and hover on dark. |
| `--paper` | White: `light` section bands, and text on black. |
| `--tilak` (#dcb13a), `--tilak-hover` (#c79a28, a shade darker) | The one accent: the gold of the tilak on Shyamsundar's forehead, sampled from the Radha Shyamsundar darshan reference. One call to action per page, text selection, the focus ring on dark. Black text on it. Nothing else. |
| `--icon-peacock` `--icon-emerald` `--icon-teal` `--icon-lotus` | Icons only, one hue per meaning: authoring, performance, code and integrations, speed. Never on surfaces. |
| `--good-color` `--bad-color` `--warn-color` | Values, judged by what the number means, not its sign. |

Components use the semantic tokens (`--background-color`, `--surface-color`, `--well-color`, `--text-color`, `--text-secondary`, `--text-muted`, `--text-faint`, `--hairline`, `--primary-color`, `--accent-color`), never the palette directly. The `light` section redefines every semantic token, so a block written once works on both.

`--text-faint` is for decoration only (link underlines, disabled states). It does not meet contrast for reading.

Never: gradients, coloured glows, tinted page backgrounds, accent left borders, a "featured" ring on one card.

## Type

| Element | Size | Notes |
| --- | --- | --- |
| h1 | `--heading-font-size-xxl` (44 to 84px) | weight 500, tracking -0.04em, leading 1 |
| h2 | `--heading-font-size-xl` (32 to 52px) | weight 500, tracking -0.03em |
| h3 | `--heading-font-size-l` (24 to 32px) | weight 500, tracking -0.015em |
| h4 to h6 | 20, 18, 16px | weight 600, no tracking |
| Lead (first p after h1/h2) | `--body-font-size-l` | `--text-secondary`, 62ch measure |
| Body | 17px, leading 1.55 | |
| Small, meta | `--body-font-size-xs` | `--text-muted` |
| Display | `--display-font-size` (56 to 144px) | hero only |

Authoring trick: inline code in a heading becomes the mono proof word. In the doc, `` # Edge Delivery sites that score `100` `` renders "100" in Geist Mono.

Sentence case everywhere. No eyebrows above headings, no sub-label under every title, no em dashes, no exclamation marks.

## Buttons (from authored formatting)

| In the doc | Class | Looks like |
| --- | --- | --- |
| **bold link** | `primary` | Solid paper on dark, solid ink on paper |
| _italic link_ | `secondary` | Quiet text link with an arrow, never a second outlined button |
| **_bold italic link_** | `accent` | Tilak gold, black text. Once per page. |

Consecutive buttons sit on one line and wrap on narrow screens. Labels say what happens ("Plan your migration"), never "Learn more", "Get started" or "Book a demo".

## Surfaces

- Cards: `--surface-color`, `--radius-card` (16px), `--shadow-card` (a hairline ring on dark; ring plus one soft shadow on paper). Never a `border` plus a shadow.
- Nested radius = outer radius minus the gap between them.
- Controls 44px tall, `--radius-control` (10px).
- Section styles (section metadata `Style`): `light` (paper band), `well` (recessed dark band), `narrow` (text measure), `center`.

## Icons

Author `:gauge:` in the doc. `decorateIconMasks` in `scripts/scripts.js` turns each icon into a CSS mask so it paints with `currentcolor`; hues by meaning are mapped once in `styles.css` (`.icon-gauge { color: var(--icon-emerald) }`). Every icon must depict its label; if none does, use no icon. Never put icons in tiles.

## Case board

`case-board` is the one physical scene on the site: black and white evidence on a dark board, joined by red thread. The red (`--thread-color`) lives in that block only and is never used for text, controls or surfaces. Paper there casts a shadow because it hangs on something. Photos are shown in black and white whatever the author uploads. It reads best with three leads of three pieces.

The first row is the target. A heading 3 starts a lead; the rows under it are its evidence, with a photo, text or both. The next text cell in a row is the letter on its back: opening a piece brings it up large, and turning it over (button, click, or drag with mouse or finger) shows the letter, typed in Geist Mono on folded grey paper. Preview at `/drafts/case-board` and `/drafts/case-board-edge`.

## Service cards

`cards (services)`: one card per service. An image cell, then a text cell with a heading 3, a paragraph and one link. Upload a bold silhouette on a transparent background (PNG); the block redraws it as rows of ink dashes, which part around the pointer (still when reduced motion is on). Black and white only. Preview at `/drafts/services`.

## Hero

`hero`: a headline on the left that changes with the act playing on the right, run by one clock. The acts tell one story about one small demo shop, so every claim is shown on a real page: taste (a crowded page is redesigned), agent (two hummingbirds build the page at the same time, one from a Figma file and one from the current site, then the outlines of the design are laid over it and fit), migration (the page is one of 253 that turn over in a wave while a number counts them, then search, booking and cart are used), visibility (three panels: performance, SEO and GEO). Paper white and stone greys under studio light, no colour.

Each act is a row: an icon and its short name in one cell (`:eye:`, `:lightning:`, `:plugs-connected:` or `:search:` picks the act), the headline and one line of text in the other. A list in the headline's cell holds the act's keywords, which are set letter by letter in the scene: Fast and Accurate for the agent, the word after the number and Functionality for migration. The words of a headline rise into place one after another; the first headline of a page load shows at once. The first headline is the page's h1, the rest are h2. A row without an icon, such as the button, stays put. It plays by itself, a second exception to the motion rule: it has a pause button and stops off screen. It also plays when a visitor has turned motion down in their system, by decision of the site's owner.

In the code, `stage.js` directs the acts, `prints.js` draws the demo pages, `panels.js` draws the parts that change while you watch, `photos.js` shoots their pictures, `keywords.js` sets the words and the counter, `bird.js` is the agent. Prints are uploaded without a colour space and converted in the shader, because the browser's own conversion takes longer than a frame. three.js is vendored in `blocks/hero/vendor` and loads after the page. The three.js skills in `.claude/skills` are from cloudai-x/threejs-skills (MIT) and describe r188; the vendored copy is r169. Preview at `/drafts/hero`.
