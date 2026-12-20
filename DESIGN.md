# shyam design system

shyam builds Adobe Edge Delivery Services sites. The name comes from Shyamsundar. The palette is black and white, like the references, with one tilak gold accent.

Settled choices. Don't ask again; change them here if they change.

| Decision | Choice |
| --- | --- |
| Look | Own system. References: vizcom.com (large medium-weight headlines, one strong accent, real product as the hero picture) and fumadocs.dev (quiet motion, mono for values, hairlines). Take decisions from them, not layouts. |
| Typeface | Geist (variable, one file) for everything; Geist Mono for code and measured values. Self-hosted in `/fonts`. |
| Icons | Phosphor, regular weight, SVGs in `/icons`. Add new ones from `@phosphor-icons/core` `assets/regular/`. |
| Theme | Black and white. Neutral black (no blue or warm cast) is the page; `light` sections are white bands. Greys are neutral too. |
| Motion | Quiet. Colour on hover (160ms), 1px on press, a critically damped spring (`--ease-spring`) for things that open. No scroll-triggered animation, parallax or auto-play. |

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
