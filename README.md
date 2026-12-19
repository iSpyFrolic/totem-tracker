# Totem Tracker

A life tracker web app for **Totem**, the multiplayer Magic: The Gathering format by Adam Bielinski
(rules: <https://abielinski.com/totem/>). In Totem, neighbours share their life: each shared life
total is a *totem*, and every player belongs to two of them. A totem falls at 0 life, 10 poison or
21 combat damage from one commander, and both of its players lose.

Built for one phone or tablet lying in the middle of the table. It runs in Safari on iPhone and
iPad and in Chrome on Android, installs to the home screen, and works offline.

**Open it:** <https://ispyfrolic.github.io/totem-tracker/>

## What it does

- **Table layout from the format's diagram.** Players sit on the screen edges and totems sit in
  the corners between them. Each stone turns to face the two players who share it, and each seat tag
  faces its player. There is also an upright layout for a single viewer.
- **Fast life changes.** Tap the left half of a stone for −1 and the right half for +1. Hold for
  steps of 10. A running delta shows the total, and rapid taps merge into one history entry.
- **Attack helper.** Offers only the pairs the attacker may attack, records which defender took the
  damage (for triggers), and handles commander damage, infect and lifelink.
- **Life and damage helper.** Covers damage, gain, pay, set and poison. It applies the Totem rule
  that you can never put the change on the totem you share with the source's controller.
  Multi-target effects (each player, each opponent) and set-life effects such as Magister Sphinx
  (measure on one totem, apply to the other) are covered.
- **Rules applied automatically.** A totem that reaches 0 life, 10 poison or 21 from one commander
  takes both players out. Simultaneous falls can end in a draw. A player who loses another way
  (decking, conceding) leaves their totems in play, each held by one player. The last player
  standing wins.
- **Turns.** A gold End turn button sits by the active player's name, facing them, and moves round
  the table as the turn passes. The toast after each pass has Undo. On crowded boards it shrinks to
  an arrow so the stones keep their size.
- **Per-player tracking.** Commander tax (partners included), monarch, initiative, turn and round
  tracker, and day/night.
- **Optional rules** from the Totem page: poison per player, and the half-life paying limit.
- **Other tools:** a random first-player spin, dice (d4–d20) and a coin, full history with undo
  (Ctrl/Cmd+Z works too), and a summary of the Totem rules.
- **Phone handling:** keeps the screen awake, vibrates on taps (Android), and blocks zoom,
  pull-to-refresh and long-press menus. Respects notches and safe areas. Saves after every change.

## Run it locally

No build step and no dependencies.

```bash
npm start            # serves http://localhost:4173 (python3 -m http.server)
npm test             # rules engine tests (node --test)
```

To try it on your phone on the same Wi-Fi, run `python3 -m http.server 4173` and open
`http://<your-computer's-IP>:4173`. Install and offline mode need HTTPS, so test those on the
deployed copy.

## Deploy

It is a static site, so any static host works. This repository deploys with GitHub Pages
(Settings → Pages → **Deploy from a branch**, branch `main`, folder `/ (root)`), so every push to
`main` goes live at <https://ispyfrolic.github.io/totem-tracker/> within a minute or so.

Netlify, Vercel or Cloudflare Pages also work: drag and drop the folder, or point them at the repo
with no build command.

### Docker

The `Dockerfile` serves the same files behind nginx on port 8080, so the app can run on any Docker
host if it ever leaves GitHub Pages. Every push to `main` publishes
`ghcr.io/ispyfrolic/totem-tracker:latest`.

```bash
docker build -t totem . && docker run -p 8080:8080 totem   # http://localhost:8080
```

Install and offline mode still need HTTPS (or `localhost`), so put a proxy with a certificate in
front of it for real use.

### Shipping an update

1. Bump `VERSION` in `version.js` (for example `1.1.0` → `1.2.0`).
2. Push to `main`.

Installed copies check the live `version.js` a few seconds after opening, every 30 minutes, and
when the app comes back to the screen (at most every 5 minutes). When it differs, they show "New version ready" with an
Update button (also in the centre menu and in Settings → Version). Updating keeps the game in
progress. Copies that are closed and reopened load the new version anyway. `sw.js` doesn't need to
change for a release.

## Install on devices

- **iPhone / iPad:** open the site in Safari, tap Share, then Add to Home Screen.
- **Android:** open it in Chrome and choose Install app, or use Settings → Install in the app.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and PWA meta tags |
| `app.js` | UI: board layout, gestures, helpers, sheets, persistence |
| `rules.js` | Pure Totem rules engine and table layout maths (tested) |
| `app.css` | Styles |
| `version.js` | Release number; installed copies compare it with the live site |
| `sw.js` | Offline cache (network first, cache fallback) |
| `manifest.webmanifest`, `icons/` | Home-screen install |
| `tests/rules.test.js` | Rules and layout tests |
| `tests/release.test.js` | Version format, and every app file is cached for offline use and copied into the Docker image |
| `Dockerfile`, `docker/nginx.conf` | Container image (nginx) for hosts other than GitHub Pages |
| `.github/workflows/` | CI (tests, image build and smoke check) and image publishing |

Unofficial fan content, not affiliated with Wizards of the Coast.
