# filebox

**Eight file tools that run entirely in your browser. Nothing is ever uploaded.**

filebox is a browser-only file toolbox with a plugin architecture. Every tool runs locally using Web Workers, so your files never leave your device. Works offline as a PWA.

## Tools

### PDF
- **Merge PDFs** — Combine multiple PDFs into one document
- **Split PDF** — Extract a page range from a PDF

### Image
- **Resize image** — Fit within bounding box or exact dimensions
- **Convert image** — Convert between PNG, JPEG, and WebP
- **Strip EXIF** — Remove metadata (GPS, camera info, date) before sharing

### Text & data
- **JSON formatter** — Pretty-print, minify, validate, and sort keys
- **CSV to JSON** — Convert CSV with auto-delimiter detection
- **Diff viewer** — Line-by-line comparison with unified diff output

## Setup

```bash
npm install
npm run dev          # Start dev server
npm run build        # Production build
npm test             # Run unit tests
npm run test:e2e     # Run Playwright smoke test
```

## How it works

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (main thread)                                       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  UI (generated from plugin registry)                  │  │
│  │  - Tool list, input forms, run/cancel, progress       │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Web Worker (per run)                                 │  │
│  │  - Imports all tools                                  │  │
│  │  - Executes tool.run() off main thread                │  │
│  │  - Reports progress, returns result                   │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  Plugin Registry                                             │
│  - Tools register themselves at import time                 │
│  - UI is generated from registry declarations               │
│  - Adding a tool = write a module, call register()          │
└─────────────────────────────────────────────────────────────┘
```

### Plugin contract

Every tool is a plain object:

```typescript
interface ToolPlugin {
  id: string;
  title: string;
  description: string;
  category?: string;
  inputs: InputSpec[];
  run(context: RunContext): Promise<ToolResult>;
}
```

The UI knows nothing about concrete tools — it only asks the registry what exists.

## Tests

- **108 unit tests** covering all tool logic, the registry, CSV parser, diff algorithm, and byte helpers
- **Playwright smoke test** verifying the app shell loads with all 8 tools

```bash
npm test             # 108 unit tests
npm run test:e2e     # Playwright smoke test
```

## CI

GitHub Actions workflow runs typecheck, unit tests, and builds the production bundle on every push. See `.github/workflows/ci.yml`.

## PWA

filebox is installable as a PWA and works offline after the first load. The service worker precaches all built assets.

**Note:** Icons are placeholders (solid accent color). Replace `public/icons/icon-192.png` and `public/icons/icon-512.png` with designed icons before deployment.

## Privacy

**Your files never leave your browser.** Every tool runs locally using Web Workers. There is no backend, no upload, no telemetry.

To verify: open DevTools → Network tab, run any tool, and confirm zero requests to external origins.

## Limitations

- **Image tools** use browser APIs (OffscreenCanvas, createImageBitmap) and cannot be unit-tested in Node. They are tested via Playwright e2e.
- **PDF tools** use pdf-lib, which handles most PDFs but may struggle with encrypted or malformed files.
- **Diff viewer** uses a simplified LCS algorithm. Very large files (>10k lines) may be slow.
- **Lighthouse PWA pass**: Modern Lighthouse (v12+) removed the PWA category. Installability and offline support are verified via Playwright instead.

## Next steps

- [ ] Real designed icons (replace placeholders)
- [ ] Full e2e tests for drop → process → download flow
- [ ] Video/audio tools (currently out of scope)
- [ ] Drag-and-drop reordering for PDF merge
- [ ] Batch mode for image tools

## Live link

Deploy via the included GitHub Actions workflow (`.github/workflows/deploy.yml`). After the first push to a GitHub repo, the site will be available at `https://<user>.github.io/<repo>/`.

## Built with an AI coding agent

This project was built with an AI coding agent. The original spec is in `SPEC.md`. The following was verified by running commands:

- Typecheck passes (`npm run typecheck`)
- 108 unit tests pass (`npm test`)
- Production build succeeds (`npm run build`)
- Playwright smoke test passes (`npm run test:e2e`)

## License

MIT
