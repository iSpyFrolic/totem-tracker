# Totem Tracker — project guide

A vanilla JS PWA life tracker for the Totem MTG format. No build, no dependencies. The README
covers features, files and deploys; these are the rules to keep.

## Commands
```bash
npm test     # rules + release tests (node --test). Run before pushing
npm start    # http://localhost:4173
```

## Rules
- **Ship by bumping `VERSION` in `version.js`** and pushing to `main`. GitHub Pages deploys `main`
  from the repo root. Installed copies compare `version.js` with the live site to offer an update.
- **Saved state** is `localStorage['totem-tracker:v1']`. Keep it readable by older and newer
  builds, or add a migration; never silently drop a game in progress.
- **New app file?** Add it to `SHELL` in `sw.js` and to the `COPY` line in the `Dockerfile`.
  `tests/release.test.js` fails until both are done.
- **Paths stay relative** (`app.js`, not `/app.js`): Pages serves the app from
  `/totem-tracker/`, the Docker image from `/`.

## Shared platform (Docker exit ramp)
Follows the webapp platform standard where it applies: no database, login or server code, so only
the portable-hosting parts do. Short name: `totem`.
- `Dockerfile` runs nginx (unprivileged, port 8080) over the same static files. `docker/nginx.conf`
  sends `no-cache` so update checks and the service worker are never stale.
- **CI** (`.github/workflows/ci.yml`) runs the tests, builds the image, starts it and checks every
  file is served with the right type. **`publish-image.yml`** pushes
  `ghcr.io/ispyfrolic/totem-tracker:latest` on every push to `main`.
- No env vars.
