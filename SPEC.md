# filebox — specification

## Spec (verbatim from the playbook, prompt 4.4)

Build "filebox": a browser-only file toolbox. No backend, no uploads.
Stack: Vite + TypeScript, Web Workers for heavy work, pdf-lib for PDF operations, Vitest + Playwright. Ask before adding other dependencies.
Scope (v1, exactly 8 tools):
- PDF: merge, split by page range
- Image: resize, convert (png/jpg/webp), strip EXIF
- Text/data: JSON formatter, CSV to JSON, diff viewer
- Tools are plugins: each exports { id, title, inputs, run } and registers itself in a registry; the UI is generated from the registry.
- Drag-and-drop input, progress for large files, cancel button, files never leave the page (verify in README with a network-tab screenshot).
- Installable PWA that works offline.
Out of scope: accounts, cloud storage, video/audio.
Acceptance: unit tests for each tool's run(); Playwright test for drop -> process -> download on 3 tools; Lighthouse PWA pass; README with GIF, architecture (plugin registry diagram), limitations, live link (GitHub Pages via Actions).
Work in small commits.

## Playbook note [R4]

"Crowded space: DEV posts from 2026 include 'From Text Cleaner to Full Toolkit: Building 30+ Free Browser Tools' and 'I Built 140+ Free Online Tools in 11 Languages'. Breadth will not stand out. The plugin registry, the tests and the network-tab proof are what to lean on."

## Implementation decisions (recorded from the build brief)

- UI: vanilla TypeScript DOM, no UI framework (keeps the bundle small and the registry-generated UI honest). Dark/light via prefers-color-scheme.
- Exactly 8 tools, no more. Plugin contract is `{ id, title, description, inputs, run }`; a central registry generates the whole UI (tool list, input form, run/cancel, download).
- Heavy work runs in Web Workers. Implement real progress reporting and a real cancel (terminate the worker and respawn it).
- Image tools: use createImageBitmap + OffscreenCanvas inside a worker. Converting through canvas inherently drops EXIF; make "strip EXIF" explicit and verify it (parse the original's EXIF marker presence before, assert absence after re-encode) in a unit test.
- Diff viewer: implement the diff yourself (LCS/Myers), no library.
- CSV to JSON: implement a correct RFC-4180-style parser yourself (quoted fields, embedded commas/newlines, escaped quotes), no library.
- PWA: hand-rolled `manifest.webmanifest` + service worker precaching the built assets (no plugin dependency), verified offline by a Playwright test that sets the network to offline after first load and reloads.
- "Files never leave the page": a DevTools network screenshot cannot be honestly automated. Instead write a Playwright test that fails if ANY request goes to a non-localhost origin during a full tool run, and describe in the README how to reproduce the network-tab check manually. State this honestly.
- "Lighthouse PWA pass": modern Lighthouse (v12+) removed the PWA category, so that check no longer exists. Verify installability + offline another way (manifest validity, service worker registration, offline reload test) and say so honestly in the README.
- "Live link (GitHub Pages via Actions)": there is no git remote and no deployment credentials, so you cannot deploy. Include a correct `.github/workflows/deploy.yml` for GitHub Pages and state in the README that the link appears after the first push.
- Commit history: scaffold -> registry + 1 tool -> remaining tools -> workers/progress/cancel -> PWA -> tests -> docs.
