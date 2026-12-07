# DESIGN.md — Bozkıredu MTAL+

## Design Direction

**Bozkıredu MTAL+** is a calm, offline-first study studio for Turkish Vocational and Technical Anatolian High School (MTAL, grades 9–12) students across **Elektrik-Elektronik Teknolojisi**, **Sağlık Hizmetleri**, **Muhasebe ve Finansman**, and common vocational courses (**Mesleki Gelişim Atölyesi 9**, **Ahilik Kültürü ve Girişimcilik 12**).

The interface prioritizes sustained textbook reading, low-end school hardware performance, and zero distraction over decorative chrome:

- **One focal workspace at a time:** Landing/onboarding leads directly into the selected field, branch, and grade ledger; unit study keeps reading and active-recall tabs in a single structured column (`max-width: 960px` studio, `1180px` shell).
- **Tabular honesty over decorative cards:** Dense curriculum listings, reference tables, and glossary records use ruled ledgers (`bz-ledger`) and semantic `<Table>` rows instead of repetitive metric tiles.
- **No decorative clutter:** Zero ambient glow, zero stock illustrations, zero emoji icons (consistent `1.75px` stroke inline SVGs in `src/components/Icons.tsx`).

---

## Component System & Theme Architecture

- **Design System:** `@astryxdesign/core` v0.7.19 extended from `@astryxdesign/theme-neutral` via `src/astryx-themes.ts` and `src/lib/astryxThemes.ts`.
- **Cascade Layers:** `src/styles/app.css` enforces `@layer reset, astryx-base, astryx-theme, app;` so Astryx component styles and theme tokens remain cleanly separated from app layout rules.
- **Brand Mark:** `src/components/BrandLogo.tsx` swaps `public/brand/bozkiredu-black.png` (light themes) and `public/brand/bozkiredu-white.png` (dark themes) automatically with the active theme's `mode`, paired with an `MTAL+` pill badge.

### 10 Built-In Study Themes

All 10 themes are defined through `defineTheme({ extends: baseNeutralTheme, ... })` in `src/lib/astryxThemes.ts` and synced to `<html data-theme data-preset>`, `<meta name="color-scheme">`, and `<meta name="theme-color">`:

| Theme ID | Turkish Label | Mode | Body Surface | Card Surface | Accent |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `bw-light` | Klasik Aydınlık (Varsayılan) | Light | `#ffffff` | `#ffffff` | `#0a0a0a` |
| `bw-dark` | Klasik Karanlık | Dark | `#09090b` | `#111113` | `#fafafa` |
| `paper` | Defter Kâğıdı | Light | `#f4efe4` | `#fcfaf5` | `#9a3412` |
| `midnight` | Gece Laciverti | Dark | `#0b1120` | `#141f36` | `#38bdf8` |
| `terminal` | Atölye Koyu | Dark | `#07100a` | `#0f1f14` | `#22c55e` |
| `nordic` | Kuzey Mavisi | Dark | `#111821` | `#1b2736` | `#2dd4bf` |
| `forest` | Orman Tahtası | Dark | `#0c1712` | `#14261e` | `#4ade80` |
| `latte` | Sütlü Kahve | Light | `#f5eee6` | `#fcf8f3` | `#92400e` |
| `slate` | Grafit Stüdyo | Light | `#eff3f7` | `#ffffff` | `#0f766e` |
| `amber` | Gece Kehribarı | Dark | `#14100b` | `#211a12` | `#f59e0b` |

---

## Self-Hosted Typography (`public/fonts/` + `public/fonts.css`)

Zero runtime requests to external font CDNs — all WOFF2 variable fonts (`latin` + `latin-ext` subsets with full Turkish glyph support `ğ, Ğ, ş, Ş, ı, İ, ö, Ö, ü, Ü, ç, Ç`) are bundled in `public/fonts/` (152 KB total) and precached by `public/sw.js`:

- **Display & Headings:** `Bricolage Grotesque` (variable 400–800)
- **Body & UI:** `Atkinson Hyperlegible Next` (variable 400–700) — chosen for disambiguated characters (`I / l / 1`, `O / 0`) in technical formulas and medical/accounting terminology
- **Code, Formulas & ASCII Diagrams:** `JetBrains Mono` (variable 400–600)
- **Reading Scale Controls:** `sm` (`14.5px`), `md` (`16px`, default), `lg` (`18px`) persisted in local storage and switchable inside every unit.

---

## Motion, Browser Surfaces & Accessibility

- **Dual Motion Mode (`Animasyonlu` / `Animasyonsuz`):** Defaults to `prefers-reduced-motion`; togglable live from the top bar, landing page, and Settings. When `data-motion="none"` (`data-animations="off"`), CSS forces `animation: none !important`, `transition-duration: 0.001ms !important`, and `scroll-behavior: auto !important`.
- **Native Browser Surfaces:** `color-scheme` meta sync, themed `scrollbar-color`, `::selection`, `caret-color`, `:focus-visible` high-contrast rings, `@media (forced-colors: active)` fallback, and clean `@media print` worksheet mode.
- **Modal & Keyboard Ergonomics:** Quick search (`Ctrl+K` / `Cmd+K`) uses a native `<dialog>` with `overscroll-behavior: contain` and `::backdrop` containment. Dynamic `document.title` tracks the active view and unit title (WCAG 2.4.2), paired with a skip link (`İçeriğe atla`).
