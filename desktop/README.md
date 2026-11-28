# SmartPOS Desktop (basic shell, demo mode)

A small Electron wrapper that opens the SmartPOS web app in a native Windows window.

**What it is:** the built web app, packaged with Electron and shown from local files. It runs with the same demo data as the live demo (an in-browser mock API), so it works offline.
**What it is not:** it does not contain the ASP.NET Core backend, a database, receipt or barcode hardware support, or an auto-updater. Data resets when the app closes. It is a packaging proof, not a finished desktop POS.

## Build
```bash
cd desktop
npm install
npm run prepare-web   # builds ../web and copies it to desktop/web-dist
npm start             # run it
npm run dist          # Windows installer (NSIS) and portable zip into desktop/dist
```
`ci/build-windows.yml` builds both on a free GitHub Windows runner. Copy it to `.github/workflows/` to use it.

## Status, honestly
- The portable zip was built and the app was started on Linux with a virtual display: it loads, uses the mock API and signs in. It was **not run on Windows**.
- The NSIS installer is configured but was not produced in the environment where this was built (it was too slow there). The CI workflow is the intended way to build it.
- The app is unsigned, so Windows SmartScreen will warn on first run.
- Default Electron icon.
