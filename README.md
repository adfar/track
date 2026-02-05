# Shift Tracker (Mobile Web App)

Simple PWA shift tracker for manual team updates on a phone.

## What it does

- Manual employee entry with:
  - Name
  - Shift start / end
  - 1st break, lunch, 2nd break
- Quick status per employee:
  - Clocked In
  - Late
  - Absent
  - On Break
  - On Lunch
- Tap-based break/lunch progress indicators:
  - `Soon` (pending)
  - `Now` (active)
  - `Done` (completed)
- Local storage persistence (data stays on-device in the browser).
- PWA support for install/offline use.

## Run it locally

Use any static server from this folder. Example:

```bash
npx serve .
```

Then open the shown URL in your mobile browser and use the browser's install option.

## Files

- `index.html`: app shell and modal
- `styles.css`: mobile-first UI styling
- `app.js`: app logic and storage
- `manifest.webmanifest`: PWA manifest
- `sw.js`: service worker cache
