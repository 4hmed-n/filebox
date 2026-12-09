import './pdf-merge';
import './pdf-split';
import './image-resize';
import './image-convert';
import './image-strip-exif';
import './json-format';
import './csv-to-json';
import './diff-viewer';
import './batch-rename';
import './duplicate-finder';
import './qr-generator';
import './smart-organizer';
import './ai-assistant';
import './color-picker';
import './fuzzy-search';

/**
 * Importing this module registers every tool with the registry.
 *
 * The import order is the order of the generated tool list, so keep it
 * deliberate: PDF, then image, then text/data.
 */
export {};
