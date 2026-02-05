# CLAUDE.md

## Project Overview

**Shift Tracker (Floor Pulse)** is a mobile-first Progressive Web App (PWA) for manually tracking employee shift status in physical locations. It is built with vanilla JavaScript (ES6 modules), HTML5, and CSS3 — no frameworks, no bundler, no build step.

All data is stored client-side in the browser's `localStorage` under the key `shift-tracker-v1`.

## File Structure

```
├── index.html              # App shell: header, toolbar, employee list, modal form, card template
├── app.js                  # All application logic: state, CRUD, rendering, event handlers
├── styles.css              # Mobile-first responsive styles with CSS custom properties
├── sw.js                   # Service Worker: cache-first offline strategy
├── manifest.webmanifest    # PWA manifest (name, icons, theme, display mode)
├── icons/
│   ├── icon.svg            # Standard PWA icon (SVG)
│   └── icon-maskable.svg   # Maskable icon variant for adaptive OS theming
└── README.md               # Basic project documentation
```

Total codebase: ~1,300 lines across 4 source files.

## Running Locally

No install or build step required. Serve the directory with any static HTTP server:

```bash
npx serve .
```

Open the URL in a mobile browser. Use the browser's "Add to Home Screen" / install prompt to use as a standalone app.

## Architecture

### Data Model

Each employee record has:
- `id` (UUID via `crypto.randomUUID()`)
- `name`, `isMinor` (boolean)
- `shiftStart`, `shiftEnd`, `break1`, `lunch`, `break2` (HH:MM strings)
- `status`: one of `clocked_in`, `on_break`, `on_lunch`, `late`, `absent`
- `phases`: object with keys `break1`, `lunch`, `break2`, each cycling through `pending` → `active` → `done`

### State Management

- Single global `state` object in `app.js`
- Mutations go through `save()` which serializes to `localStorage`
- On load, state is read from `localStorage` and normalized/validated
- No external state library

### Rendering

- Imperative DOM manipulation (no virtual DOM)
- Uses an HTML `<template id="employeeCardTemplate">` for employee cards
- `render()` function rebuilds the employee list from state
- Status summary filter pills show counts per status; clicking filters the list

### Service Worker (`sw.js`)

- Cache name: `shift-tracker-cache-v1`
- Caches all static assets on install
- Cache-first fetch strategy: serve from cache, fall back to network, cache new responses
- Offline fallback: returns `./index.html` if both cache and network fail

## Code Conventions

### JavaScript
- ES6 modules (`type="module"` in the script tag)
- `const` / `let` only (no `var`)
- camelCase for variables and functions
- UPPER_SNAKE_CASE for constants (`STORAGE_KEY`, `STATUS_OPTIONS`, `PHASES`)
- Arrow functions for callbacks
- DOM references cached in a single `dom` object at module scope
- No classes — functional style with plain objects

### CSS
- CSS custom properties for colors and theming
- Mobile-first: base styles target small screens, media queries add desktop adjustments
- BEM-like class naming (e.g., `employee-card`, `card-head`, `status-select`)
- 44px minimum touch target height for buttons
- `prefers-reduced-motion` support

### HTML
- Semantic elements (`<main>`, `<header>`, `<section>`, `<article>`, `<dialog>`)
- ARIA attributes: `aria-live="polite"` on the list, `aria-label` on interactive elements
- Native `<dialog>` element for the modal form
- Native form validation (`required`, `maxlength`)

## Dependencies

Zero npm or runtime dependencies. External resources loaded via CDN:
- **Google Fonts**: Manrope (500/600/700) and Space Grotesk (500/700)

Browser APIs used: localStorage, Service Worker, Fetch, Web App Manifest, crypto.randomUUID(), Intl.DateTimeFormat.

## Testing

No automated test suite exists. Manual testing can be done by serving the app and interacting with it in the browser. Playwright has been used for ad-hoc UI testing (see `.playwright-mcp/` logs).

## CI/CD

No CI/CD pipeline is configured. No GitHub Actions, linting, or automated checks.

## Key Patterns to Preserve

1. **No build tooling** — keep the app as a zero-dependency vanilla web app
2. **Single-file architecture** — all JS logic lives in `app.js`; avoid splitting into modules unless the file becomes unmanageable
3. **Offline-first** — update the `STATIC_ASSETS` list in `sw.js` when adding new files, and bump `CACHE_NAME` version to bust the cache
4. **Mobile-first design** — all UI changes should be tested at small viewport widths first
5. **Accessibility** — maintain ARIA attributes, semantic HTML, and keyboard navigability
6. **LocalStorage persistence** — the app has no backend; all data lives in the browser
