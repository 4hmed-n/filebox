# filebox

Browser-based file toolbox. All processing happens client-side — files never leave your device.

## Tools

**PDF**
- Merge multiple PDFs into one
- Split PDF by page range

**Image**
- Resize images (fit or exact dimensions)
- Convert between PNG, JPEG, WebP
- Strip EXIF metadata

**Text & Data**
- JSON formatter with validation
- CSV to JSON converter
- Text diff viewer

**File Management**
- Batch rename with patterns
- Find duplicate files
- Fuzzy file search
- Smart file organizer

**Generators**
- QR code generator
- Color picker from images

**Experimental**
- AI assistant for natural language commands

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Architecture

Each tool is a plugin that exports `{ id, title, inputs, run }` and registers itself. The UI is generated from the registry — adding a tool means writing one module.

Heavy operations run in Web Workers to keep the UI responsive. The app works offline as a PWA.

## Live Demo

https://4hmed-n.github.io/filebox/

## License

MIT
