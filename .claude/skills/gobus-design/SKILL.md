---
name: gobus-design
description: The GoBus Travel Chicago "Night Route" design system — colours, type, section padding, cards, buttons, images and motion for index.html. Load before adding or changing any section, card, button, image or spacing on the GoBus site so new work matches the existing theme.
---

# GoBus "Night Route" design system

Single-page site: everything lives in `index.html` (one `<style>` block in `<head>`, scripts at the end of `<body>`). Later rules in the stylesheet override earlier ones, so check the whole file for a selector before adding a new rule for it.

The theme is a night-time Chicago coach: ink-navy, warm off-white paper, Chicago-flag sky blue, signal red stars, and an amber "destination sign" accent.

## 1. Tokens (`:root`)

Always use the variable, never a raw hex, unless the value is listed as a one-off below.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0A1424` | Text, dark panels, selected pills, ink buttons |
| `--ink-2` / `--ink-3` | `#101E33` / `#17294A` | Raised surfaces on dark, ink button hover |
| `--paper` | `#F7F8FA` | Page background, chips, input fills |
| `--paper-2` | `#EEF1F5` | Image placeholders, avatar fills |
| `--sky` / `--sky-soft` | `#41B6E6` / `#74D2F7` | Focus rings, `.nl` underline, accents on dark |
| `--red` / `--red-d` | `#E4002B` / `#B80023` | Primary CTA, eyebrows, `<em>` in headings, hover state |
| `--amber` | `#FFB547` | Small kicker labels on dark/hero only |
| `--muted` / `--muted-d` | `#5D6B7E` / `#9FB0C6` | Secondary text on light / on dark |
| `--line` / `--line-d` | 12% ink / 12% white | Hairline borders and dividers |
| `--r` | `28px` | Large card radius |
| `--w` | `1520px` (1760px ≥1700px viewport) | Max content width |

One-offs already in use: the City Tour and "Where" dark panels use `#08233F`; pure `#fff` is used for card surfaces and white sections.

## 2. Type

| Role | Font | Notes |
|---|---|---|
| Headings `h1–h3` | `var(--display)` Satoshi (Fontshare), 700 | `letter-spacing:-.025em` (section `h2` `-.02em`); `line-height:1` |
| Body | `var(--sans)` Satoshi (Fontshare; weights 400/500/700/900), weight 500 | `line-height:1.6` |
| Emphasis | `var(--serif)` Instrument Serif italic | Only inside headings, via `<em>` |
| Labels / numbers | `var(--mono)` JetBrains Mono 700 | Uppercase, `letter-spacing:.12–.14em`, `.7–.78rem` |

Scale:
- `h2` section title: weight **700**, `clamp(1.9rem,3.3vw,3rem)`, `em.nl` at `.82em` (one rule at the end of the stylesheet covers every section; don't restate per section)
- `h3` card title: `clamp(1.3rem,2vw,1.9rem)`
- `.lead`: `clamp(1.02rem,1.4vw,1.15rem)`, `--muted`, max `52ch`
- Small/meta: `.82–.93rem`

### Section heading pattern (use for every new section)

```html
<div class="section-head rv">
  <div><p class="eyebrow">Short label</p>
  <h2 id="x-title">Main line <em class="nl">second line.</em></h2></div>
  <p class="lead">One or two sentences.</p>
</div>
```

`.eyebrow` = red mono label with a ✶ star. `em.nl` drops to a new line at 72% size, red serif italic, with a sky-blue dash before it. Every section has exactly one `h2` with an `id` that the `<section aria-labelledby>` points to.

## 3. Spacing and section rhythm

| Token | Value | Where |
|---|---|---|
| `--sec` | `clamp(3rem,5.5vw,5rem)` | Top and bottom padding of every `.section` and `.tour` |
| `--sec-tight` | `clamp(2rem,3.5vw,3rem)` | First section after the thin services line (`.tq + .section`) |
| `--head-gap` | `clamp(1.8rem,3.2vw,2.8rem)` | `.section-head` → content |
| `--gap` | `1.2rem` | Gap between cards in a grid |
| `.wrap` | `min(var(--w), 100% - clamp(2rem,5vw,6rem))` | Horizontal gutter; every section's content sits in one `.wrap` |

**The one rule:** the visible gap between two sections is always one `--sec`.
- Neighbouring sections with **different** backgrounds: both keep full padding (the colour change marks the break).
- Neighbouring sections with the **same** background: add `section--join` to the second one (drops its top padding).

Current page order and backgrounds:

| # | Section | Background | Class |
|---|---|---|---|
| 1 | Hero | image + ink | `.hero` |
| 2 | Services line | paper | `.tq` |
| 3 | Fleet `#fleet` | white | `.section.fleetsec` |
| 4 | Where we drive `#where` | paper | `.section` |
| 5 | Services `#charter` | paper | `.section.section--join` |
| 6 | How booking works | paper | `.section.section--join.ride` |
| 7 | City Tour `#tour` (**hidden** for now via `hidden` attr; `.tour[hidden] + .section` drops About's top padding) | `#08233F` | `.tour` |
| 8 | About `#about` | paper | `.section` |
| 9 | Quote `#quote` | paper | `.section.section--join` |
| 10 | Reviews `#reviews` | paper; inside, an inset rounded photo panel (`.reviews__panel`: Chicago night photo + ink overlay, light text). Quote on the left; paper side notches at mid-height hold prev/next; a bottom-right notch (`.reviews__trust`) holds a white badge with "Trusted by Chicago groups", avatars and rating | `.section.section--join.reviews` |
| 11 | FAQ `#faq` | white | `.section.bg-white` |
| 12 | Footer | paper gradient | `footer` |

When adding, moving or re-colouring a section, update `section--join` on it and on the section after it, and update this table. Never use inline `style="padding…"` or `style="background…"` on a section; use `section--join`, `bg-white` or `dark`.

Inside cards: padding `clamp(1.4rem,3vw,2.4rem)`; image cards use a `10px` inner frame (`padding:10px`) with the image radius 8px less than the card's.

## 4. Surfaces and cards

- Light card: `background:#fff; border:1px solid var(--line); border-radius:16px` (small/medium) or `var(--r)` (large).
- Hover lift: `transform:translateY(-4px); box-shadow:0 22px 44px rgba(10,20,36,.08)`, transition `.35s cubic-bezier(.2,.7,.2,1)`.
- Dark panel: `var(--ink)` or `#08233F`, text white, secondary text `--muted-d`, borders `--line-d`.
- Chips/tags: `999px` radius, `--paper` fill, `.82rem` 600.
- Pill filters/tabs: white pill container with `--line` border; selected = ink fill, white text, count in `--sky`.
- Divider lists (`dl`, specs): `border-top`/`border-bottom:1px solid var(--line)`, label in mono uppercase muted.

### Notch badge (`.about__notch`, `.fv__notch`)

To put a key number or label on a photo, cut a notch out of the photo's bottom-right corner. It is a block in the card's background colour (`--nb`) with a top-left radius, and two `radial-gradient` pseudo-elements make the curved inner corners (`--nr` sets their size). Inside sits a red badge (`border-radius:16px`, red shadow): a big display number plus a two-line mono uppercase label (e.g. **56** SEATS / MAX). Set `--nb` to whatever is behind the photo (`#fff` on fleet cards, `--paper` on About).

### Icon stepper (`.rt`, "How booking works")

No card or background: a centred 4-column stepper (max 1120px) on the section's paper. Each stop, centred: mono red "Stop 0X" label, a white line icon in a 56px ink circle (6px paper border so the line stops short of it, soft shadow) sitting on a dotted connector (grey `radial-gradient` dots, 12px apart), then `h3` and a short muted `p`. The connector runs from the first icon to the last; red dots fill it left to right when it scrolls in (`.rv` → `.in`, animated with `clip-path:inset()`, not `scaleX`, so the dots never stretch). The section's CTA (`btn--red` "Request a quote") is centred below the stepper (`.rt__cta`). ≤700px the stops stack, centred, with short vertical connectors between them.

### Fleet cards (`.fc`, "Pick the right bus")

Full-photo cards, no white frame: the photo (in `.fc__media`, which alone has the `var(--r)` radius and `overflow:hidden`) fills the card under a dark bottom gradient. Top-left: passenger count big and bold on the photo (**56** + mono "PASSENGERS / MAX"). Top-right notch (`.fc__best`): red mono "Best for" + paper chips. Bottom: white `h3` and one light line. Bottom-left notch (`.fc__cta`): an arrow-only round `btn--red` (text kept for screen readers). Both notches are always visible; the only hover effect is a slow photo zoom. The notches sit on the card, outside `.fc__media`, so the rounded clip never cuts them (no hairlines). Whole card is clickable. 3 columns, 2 ≤1000px, 1 ≤640px.

### Destination cards (`.wd`, "Where we drive")

Built only from the site's existing pieces. 4-column grid (2 ≤1100px, 1 ≤640px) of equal-height white cards (`22px` radius, `8px` inner frame, hover lift). The cards use `grid-template-rows:subgrid` so every header panel in a row has the same height. Header: a `--paper` panel (`.wd__sign`, 16px radius) with an `h3` (red serif `em`) and a muted line. Two notches in the card's white: top-right `.wd__notch` with the red count badge (**02** STOPS); bottom-left `.wd__tag` with the red mono "✶ Label". Below: a hairline-divided list of `<a href="#quote" data-drop="…">` destinations (name, optional mono drive time, arrow). After the grid: one centred `btn--red` ("Plan my trip") and a small centred note.

### Event cards (`.ev`, services section `#charter`)

4-column wrapping row (3 ≤1280px, 2 ≤1000px, 1 ≤640px; set by `--cols`) of white cards, with an incomplete last row centred, with a `10px` inner frame and hover lift. Each card: a 4/3 photo (`.ev__pic`) with a **top-right text notch** (`.ev__notch`, curved corners from two `radial-gradient` pseudo-elements, like §4's notch badge mirrored to the top, `--nb:#fff`), then `.ev__body` with `h3` and a short muted `p`. No button in the body: an arrow-only round `btn--red` (text kept for screen readers, `data-service`) sits in a small **bottom-left photo notch** (`.ev__cta`) that slides in on hover/focus (always shown on touch). The whole card is clickable too.
Notch text: `<b><mark>Key words</mark> rest of line,</b><em>serif italic red line.</em>`. `mark` is a half-height highlighter: soft red (`rgba(228,0,43,.28)`) on the lower half of the words only. Keep it to two short lines; never put invented numbers or stats there.

## 5. Buttons

Every button is a pill with a round icon on the right:

```html
<a class="btn btn--red" href="#quote"><span class="btn__tx">Get a free quote</span><span class="btn__ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg></span></a>
```

| Variant | Use |
|---|---|
| `btn--red` | Primary action (quote). One per card or section. |
| `btn--ink` | Secondary on light |
| `btn--white` / `btn--ghost` | On dark or image backgrounds |
| `btn--line` | Tertiary outline on light |

The icon circle rotates 45° on hover. Text links use `.link` or `border-bottom:2px solid var(--red)`.

## 6. Images

- Source: free **Unsplash License** photos only (not Unsplash+ / `plus.unsplash.com`, and never images pulled from Google search, which are usually copyrighted). Prefer real Chicago places.
- Large/hero-size images serve up to 4K with a `srcset`:

```html
<img loading="lazy"
  src="https://images.unsplash.com/PHOTO-ID?auto=format&fit=crop&q=80&w=1600"
  srcset="…&w=800 800w, …&w=1200 1200w, …&w=1600 1600w, …&w=2400 2400w, …&w=3200 3200w, …&w=3840 3840w"
  sizes="(max-width:760px) 92vw, 70vw"
  alt="What the photo shows" width="3840" height="2560" decoding="async"
  style="--fp:50% 50%" />
```

  Small thumbnails (fleet cards, review pics) can stop at `w=900`.
- Always write `alt` describing the scene, `width`/`height` for layout stability, `loading="lazy"` below the fold.
- Images fill their frame with `object-fit:cover` and a slow `scale(1.05)` zoom on card hover.

### Image adjustment (services carousel `.xc__card>img`)

Each photo can be tuned in its own `style` attribute without touching the CSS:

| Variable | Default | Effect |
|---|---|---|
| `--fp` | `50% 50%` | Focal point (`object-position`). Lower the second value to show more of the top. Keeps the subject visible when the card collapses to a strip. |
| `--bri` | `1` | Brightness (e.g. `.9` to darken a bright sky so white text reads) |
| `--sat` | `1` | Saturation |
| `--con` | `1` | Contrast |

Example: `style="--fp:50% 35%;--bri:.92;--sat:1.05"`. Inactive cards are automatically dimmed a little from these values. To add the same controls to another image block, copy the `--fp/--bri/--sat/--con` pattern from the `.xc__card>img` rule.

Text over photos always sits on a bottom gradient `linear-gradient(0deg,rgba(5,10,20,.88) 0%,rgba(5,10,20,.5) 38%,transparent 68%)`.

## 7. Motion

- Easing: `cubic-bezier(.2,.7,.2,1)` for everything; durations `.2s` (colour), `.35s` (lift), `.6s` (image zoom).
- Scroll reveal: add class `rv` to a block; JS adds `.in`.
- Every animation needs a `@media(prefers-reduced-motion:reduce)` off switch.

## 8. Responsive

Breakpoints in use: `1100px` (nav collapses, two-column grids → one), `1000px`, `900px`, `760px` (phones: single column, full-width buttons), `560px`, `380px`.
Three-card grids go 3 → 2 (≤1000px) → 1 (≤640px). Inputs use `font-size:16px` so iOS doesn't zoom.

## 9. Accessibility checklist

- Focus: `:focus-visible` outline 3px (red globally, sky on pills/tabs).
- Decorative SVGs `aria-hidden="true"`; icon-only buttons need `aria-label`.
- Contrast: body text `--ink` on paper/white; on dark use `#fff` or `--muted-d`, never `--muted`.

## 10. Before you finish a change

1. Used tokens, not new hex values or one-off paddings.
2. Section gap rule (§3) still holds; the table is up to date.
3. Checked at 1440px, 1000px, 760px and 380px widths.
4. New images: free license, `srcset`, `alt`, `width`/`height`.
