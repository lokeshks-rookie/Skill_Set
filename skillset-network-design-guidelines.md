# Design Guidelines — "Loki's Skillset"

This file is the single source of truth for every visual decision in the project. The functional prompt defines behavior; this file defines appearance. Where the functional prompt says "visual tokens live in one theme file," that file is `/client/src/styles/theme.css`, built from Section 11.

Reference: the Polar website (13 screenshots supplied). Take the principles, not the content. Do not copy Polar's logo, copy text, or imagery.

---

## 1. Design Principles

1. **Monochrome with one whisper of color.** The interface is near-black and greyscale. The single cool tint, `#B7C5CC`, is reserved for focus, selection, and active paths. Nothing else carries chroma.
2. **Depth through tone and hairlines, never shadows.** Separate layers with slightly lighter fills and 1px borders. No drop shadows, no glows, no blurs, no gradients on UI surfaces.
3. **Restraint and generous space.** Large margins, large gaps, few elements per view. If a screen feels busy, remove something instead of shrinking it.
4. **Two-tone typography.** Headlines pair a bright first line with a muted continuation line ("Pricing that scales with you" in bright, "Start free, upgrade as you grow" in grey). Use this pattern wherever a title has a supporting statement.
5. **Technical, drafted aesthetic.** Thin 1px strokes, geometric line art, corner-tick frames, small round joints at line intersections. The product should feel like an engineering diagram.
6. **Pill for actions, soft rectangle for containers.** Buttons, inputs, and toggles are fully rounded. Cards and panels use large radii. Never mix the two (no pill-shaped cards).
7. **Nested containers.** A dark outer shell holds lighter inner panels with smaller radii and a thin header row (title left, context label right in muted grey). Use this for the side panel and modals.
8. **Quiet motion.** Slow, eased, purposeful, never decorative loops on core UI.

---

## 2. Color

### 2.1 Palette (supplied, exhaustive)

| Token | Hex | Role |
|---|---|---|
| `--c-canvas` | `#131313` | Page and canvas background, text on light fills |
| `--c-line` | `#343434` | Hairline borders, dividers, secondary-button fill, pressed states |
| `--c-line-strong` | `#525252` | Edge lines, hover borders, dividers needing more presence |
| `--c-mute` | `#767676` | Subtitle second line (large text only), placeholders, disabled |
| `--c-text-2` | `#9A9A9A` | Secondary text, metadata, paths, icon default |
| `--c-text-3` | `#BBBBBB` | Strong secondary text, root card border, body text on raised surfaces |
| `--c-text-1` | `#D7D7D7` | Primary text, primary button fill, headings |
| `--c-accent` | `#B7C5CC` | The only tint: focus ring, selection, active path, link hover |

### 2.2 Derived surfaces (the only allowed blends)

Polar's cards sit slightly lighter than the page. Reproduce that with two tints of `#D7D7D7` over `#131313`, and nothing else:

| Token | Value | Use |
|---|---|---|
| `--c-surface-1` | `#1B1B1B` (`#D7D7D7` at 4% over canvas) | Cards, node fill, inner panels |
| `--c-surface-2` | `#232323` (`#D7D7D7` at 8% over canvas) | Hovered cards, menu hover rows, inputs |

### 2.3 Single functional exception

The palette has no destructive or error color. Add exactly one:

| Token | Hex | Use |
|---|---|---|
| `--c-danger` | `#E5484D` | Delete action label, delete confirm button, error messages. Polar uses red only for a negative figure; do the same, sparingly. |

### 2.4 Rules

- No pure white (`#FFFFFF`) and no pure black (`#000000`).
- No color outside Sections 2.1 to 2.3. No gradients on UI. No opacity tricks to invent new greys beyond the two surface tints.
- Accent appears at most once per region (one selected node, one focused input, one active path).

### 2.5 Contrast reference (approximate WCAG ratios)

| Foreground on `#131313` | Ratio | Allowed for |
|---|---|---|
| `#D7D7D7` | ~12.9:1 | All text |
| `#B7C5CC` | ~10.5:1 | All text |
| `#BBBBBB` | ~9.7:1 | All text |
| `#9A9A9A` | ~6.6:1 | All text |
| `#767676` | ~4.1:1 | **Large text (24px+) and non-essential text only. Fails AA for small text.** |
| `#525252` | ~2.4:1 | Decorative lines only, never text |
| `#343434` | ~1.5:1 | Hairlines and fills only, never text |

Rules that follow from this: body and label text uses `#9A9A9A` or brighter. `#767676` is limited to the muted second line of large two-tone headings, placeholders, and disabled states. On `--c-surface-2` or `#343434` fills, use `#BBBBBB` or brighter for text.

---

## 3. Typography

### 3.1 Typeface

**Darker Grotesque** only. One family, no secondary font, no monospace. Load with `next/font/google`:

```ts
import { Darker_Grotesque } from "next/font/google";

export const sans = Darker_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans",
});
```

Apply `sans.variable` on `<html>` and set `font-family: var(--font-sans), system-ui, sans-serif` globally.

### 3.2 Constraint you must respect

Darker Grotesque has a small x-height and renders visually smaller than typical grotesques at the same pixel size, and its light weights get thin on dark backgrounds. Compensate:

- Scale every size up roughly 10 to 15% versus a normal UI scale.
- Never use weight 300 or 400 for text under 24px. Body and labels use 500; emphasis uses 600.
- No text below 14px anywhere, including metadata.

### 3.3 Scale

| Role | Size / line-height | Weight | Tracking | Color |
|---|---|---|---|---|
| Display (root card label, empty state) | 56 / 56 | 500 | -0.02em | `#D7D7D7` |
| Display supporting line | 56 / 56 | 500 | -0.02em | `#767676` |
| Heading L (panel title) | 36 / 40 | 500 | -0.015em | `#D7D7D7` |
| Heading M (modal title, node label on root) | 28 / 32 | 600 | -0.01em | `#D7D7D7` |
| Node label | 20 / 24 | 600 | 0 | `#D7D7D7` |
| Body | 19 / 26 | 500 | 0 | `#BBBBBB` |
| Secondary / path / meta | 16 / 22 | 500 | 0.01em | `#9A9A9A` |
| Micro label (uppercase tags) | 14 / 18 | 600 | 0.08em, uppercase | `#9A9A9A` |
| Button | 18 / 1 | 600 | 0 | per button |

Maximum line length for notes and body: 64 characters. Use `text-wrap: balance` on headings.

---

## 4. Iconography

**Lucide React** (`lucide-react`) exclusively. No emoji, no other icon sets, no custom icons except the optional line-art node images (Section 8.3).

- Default: `strokeWidth={1.5}`, `absoluteStrokeWidth` enabled so stroke stays 1.5px at every size. Round caps and joins (Lucide default).
- Sizes: 16 (menu rows, inline), 20 (buttons, search), 24 (toolbar, empty states).
- Color: `currentColor`. Default `#9A9A9A`; on hover or in primary context `#D7D7D7`.
- Buttons with an onward action carry a trailing `ChevronRight` or `ArrowRight`, as in Polar's "Get Started >" and "Learn more ->".

Required mapping:

| Purpose | Icon |
|---|---|
| Search | `Search` |
| AI search mode | `Sparkles` |
| Add a subnetwork | `FolderPlus` |
| Add a sub skill | `FilePlus` |
| Edit | `Pencil` |
| Delete | `Trash2` |
| Collapse / expand subtree | `ChevronDown` / `ChevronRight` |
| Close panel or modal | `X` |
| Upload image | `ImagePlus` |
| Fit view | `Maximize` |
| Zoom in / out | `Plus` / `Minus` |
| Loading | `LoaderCircle` (rotating) |
| Error | `CircleAlert` |
| Previous / next | `ChevronLeft` / `ChevronRight` |

---

## 5. Shape, Spacing, Borders

- **Spacing:** 4px base unit. Common steps: 4, 8, 12, 16, 24, 32, 48, 64.
- **Radii:** pill `9999px` (buttons, search input, toggles); outer shell `24px`; card/node `20px`; inner panel `14px`; menu `14px`; menu item and input `10px`; image well `12px`.
- **Borders:** 1px solid `#343434` default; `#525252` on hover; `#B7C5CC` when selected or focused. Dividers are full-width 1px `#343434` hairlines between sections, as in Polar.
- **Panel padding:** 24px on small panels, 32px on large. Header rows inside shells: title left in `#D7D7D7`, context label right in `#9A9A9A`.
- **Shadows:** none.

---

## 6. Components

### 6.1 Buttons (pill)

- **Primary:** fill `#D7D7D7`, text `#131313`, weight 600, height 48px, horizontal padding 24px, trailing `ChevronRight` 16px where the action advances. Hover: fill `#BBBBBB`. Pressed: fill `#9A9A9A`.
- **Secondary:** fill `#343434`, text `#D7D7D7`, same dimensions (matches Polar's "Contact Sales"). Hover: fill `#525252`.
- **Ghost / text:** no fill, text `#D7D7D7`, no border; hover text `#B7C5CC`.
- **Destructive:** fill `#E5484D`, text `#131313`. Used only in the delete confirmation.
- **Icon button:** 40px circle, no fill, icon `#9A9A9A`; hover fill `#232323`, icon `#D7D7D7`.
- **Disabled:** fill `#343434`, text `#767676`, no hover response.

### 6.2 Inputs

Fill `#232323`, 1px border `#343434`, radius 10px (search input is a pill), height 48px, text `#D7D7D7`, placeholder `#767676`. Focus: border `#B7C5CC` plus a 2px outline of `#B7C5CC` at 2px offset. Error: border and message in `#E5484D`.

### 6.3 Context menu (right-click)

Floating panel: fill `#232323`, 1px border `#343434`, radius 14px, padding 6px, min width 240px. Rows: height 40px, radius 10px, 12px gap between icon and label, icon 16px `#9A9A9A`, label 18px weight 500 `#D7D7D7`. Hover and keyboard-focus row: fill `#343434`. Delete row: icon and label `#E5484D`, separated above by a 1px `#343434` divider. Open with a 120ms fade plus 4px upward settle.

### 6.4 Modal (add and edit)

Nested-shell pattern. Outer shell: fill `#131313`, 1px `#343434`, radius 24px, width 480px. Header row: title left (Heading M), "Add sub skill in <parent label>" context right in `#9A9A9A`. Inner panel: fill `#1B1B1B`, radius 14px, padding 24px, holding the fields. Footer: Secondary (cancel) and Primary (save) pills right-aligned. Backdrop: `#131313` at 72% opacity, no blur.

### 6.5 Search

- **Trigger:** 40px circle icon button, top right. On click it expands into a pill input, 360px wide, animating width over 200ms.
- **Mode toggle:** segmented pill inside the panel, two options ("Search" and "AI" with `Sparkles`). Active segment fill `#343434`, text `#D7D7D7`; inactive text `#9A9A9A`.
- **Dropdown:** fill `#1B1B1B`, 1px `#343434`, radius 16px, padding 8px, max 8 rows. Row: height 56px, radius 10px; label 19px weight 600 `#D7D7D7`; below it the ancestor path 16px `#9A9A9A`. Matching characters are weight 700 in `#D7D7D7`, never recolored. Active row fill `#232323` with a 1px `#B7C5CC` left bar.
- **AI results:** each row adds a one-line "matched via <term>" in `#9A9A9A` and a 16px `Sparkles` icon.
- **States:** loading shows `LoaderCircle`; empty shows "No related skills found" in Heading M with the supporting line in `#767676` (two-tone).

### 6.6 Side panel (details and notes)

Right-docked, width 420px, fill `#131313`, left border 1px `#343434`. Header row: node label (Heading L) and `X` icon button. Breadcrumb in secondary text. Children listed as rows separated by 1px hairlines with trailing `ChevronRight`. Notes editor: borderless text area on `#1B1B1B`, radius 14px, body text.

### 6.7 Toasts

Pill-shaped, fill `#343434`, text `#D7D7D7`, 16px icon, bottom center. Errors use `CircleAlert` in `#E5484D`.

### 6.8 Canvas controls

Zoom, fit-view, and minimap toggle sit in a vertical stack bottom-left: 40px circle icon buttons with 1px `#343434` border and fill `#1B1B1B`. Minimap: fill `#131313`, 1px `#343434`, radius 14px; node dots `#767676`, viewport mask outline `#B7C5CC`.

---

## 7. The Canvas

- **Background:** `#131313` with a React Flow dot grid, dot color `#343434`, 24px gap, 1px dots. Optional: a static film-grain noise overlay at no more than 4% opacity, fixed to the viewport (not transformed with pan or zoom) as a nod to Polar's grained surfaces. Off if it costs frame rate.
- **Edges:** bezier curves, 1.5px stroke, `#525252`, round caps, no arrowheads, no labels. Edges on the path from root to the selected node switch to `#B7C5CC`. Hovering a node brightens its direct edges to `#767676`. Transition 150ms.
- **Connection ports:** invisible. Do not render handle dots.
- **Selection:** the selected node gets a `#B7C5CC` border. Nothing else changes.
- **Search arrival:** after jumping to a result, pulse the node border from `#B7C5CC` to its resting color over 1.2s, once.

---

## 8. Node Cards

### 8.1 Anatomy

Adapted from Polar's numbered feature tiles (corner-tick frame, line illustration centered, label bottom-left).

- **Size:** 200px wide, aspect ratio 1:1.1. Fill `#1B1B1B`, radius 20px, padding 20px.
- **Image well:** top and center, 1:1, radius 12px, contained with 12px inner padding, never stretched.
- **Label:** bottom-left, 20px weight 600 `#D7D7D7`, max 2 lines, ellipsis after.
- **Child count (network nodes only):** top-left, micro label style, `#9A9A9A`. Collapse toggle: top-right, 20px chevron.
- **Hover:** border moves to `#525252`, fill to `#232323`.

### 8.2 Types

| Type | Frame |
|---|---|
| **Root** | 1.25x scale, 1px border `#BBBBBB`, label in Heading M, no image required. This is the only node with a brighter resting border. |
| **Network** | 1px hairline border `#343434` plus **corner ticks**: four L-shaped marks, 12px arms, 1px stroke `#9A9A9A`, at each corner (hover: `#B7C5CC`). Signals "folder." |
| **Skill** | Plain closed 1px border `#343434`, no ticks. Signals "file." |

### 8.3 Images

User-supplied images render in greyscale by default (`filter: grayscale(1)`) so the canvas stays monochrome, returning to full color on hover and when selected. Missing image: show an empty well with a 1px dashed `#343434` outline and a centered `ImagePlus` icon in `#767676`. Suggest in the upload field that line-art or logo images with transparent backgrounds fit the aesthetic best.

---

## 9. Layout of the App Shell

- **Top bar:** transparent over the canvas, 80px high, 32px side margins (Polar uses roughly 3.5% side margins). Left: the text "Loki's Skillset" at Heading M, with a thin line-art mark optional. Right: search trigger. No navigation links.
- **Canvas:** full-bleed beneath the bar.
- **Side panel:** docks right and shrinks the canvas viewport rather than overlaying it.
- **Responsive:** below 768px the side panel becomes a bottom sheet (radius 24px top corners, drag handle a 40px by 4px pill in `#525252`), node cards scale to 160px, and the search expands to full width.

---

## 10. Motion

| Interaction | Duration | Easing |
|---|---|---|
| Hover color and border changes | 150ms | ease-out |
| Menu, dropdown open | 120ms fade plus 4px settle | ease-out |
| Modal open | 200ms fade plus 8px rise | cubic-bezier(0.2, 0.8, 0.2, 1) |
| New node appears | 240ms fade plus scale from 0.96 | cubic-bezier(0.2, 0.8, 0.2, 1) |
| New edge draws | 320ms stroke-dashoffset draw-in, parent to child | ease-in-out |
| Collapse / expand subtree | 240ms, children fade while moving toward the parent | ease-in-out |
| Search pill expands | 200ms | ease-out |

Optional, subtle: Polar animates radial line illustrations in its feature cards. The empty-state illustration (a lone root with faint radiating 1px lines at `#343434`) may breathe slowly (8s loop, opacity only). Respect `prefers-reduced-motion`: disable all transforms and loops, keep opacity fades at 80ms.

---

## 11. Theme File (build this first)

`/client/src/styles/theme.css` (Tailwind v4 `@theme`; if on v3, mirror these keys in `tailwind.config`):

```css
@theme {
  --color-canvas: #131313;
  --color-line: #343434;
  --color-line-strong: #525252;
  --color-mute: #767676;
  --color-text-2: #9a9a9a;
  --color-text-3: #bbbbbb;
  --color-text-1: #d7d7d7;
  --color-accent: #b7c5cc;
  --color-surface-1: #1b1b1b;
  --color-surface-2: #232323;
  --color-danger: #e5484d;

  --radius-pill: 9999px;
  --radius-shell: 24px;
  --radius-card: 20px;
  --radius-panel: 14px;
  --radius-item: 10px;

  --font-sans: var(--font-sans), system-ui, sans-serif;
}
```

Components must consume these tokens only. No hex literals inside components. No arbitrary Tailwind color values.

---

## 12. Accessibility

- Honor the contrast table in Section 2.5. Any text on `#343434` or `#232323` fills is `#BBBBBB` or brighter.
- Every interactive element has a visible focus state: 2px `#B7C5CC` outline at 2px offset.
- Minimum hit target 40x40px.
- Full keyboard path for the context menu, modals, and search dropdown (arrow keys, Enter, Escape).
- Icon-only buttons carry `aria-label`.
- Do not rely on color alone: selection also changes border and context menu delete includes the word "Delete".

---

## 13. Do and Do Not

**Do:** keep surfaces flat; use hairlines for structure; keep text left-aligned; use the two-tone heading pair; leave large empty space around the canvas controls; keep icon stroke at 1.5.

**Do not:** add shadows, gradients, glows, or glassmorphism; introduce colors outside Section 2; use pure white or black; use bold weights above 700; use all-caps beyond micro labels; use emoji; mix rounded-pill shapes into cards; center-align body text; shrink text below 14px; add decorative animation to core UI.
