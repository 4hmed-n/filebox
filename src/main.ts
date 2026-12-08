import './style.css';
import './tools/index';
import { mountApp, type Executor } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('filebox: the #app element is missing from index.html');
}

/**
 * v0 executor: run the plugin on the main thread.
 * `src/worker/runner.ts` replaces this with a Web Worker.
 */
const execute: Executor = async ({ tool, values, onProgress, signal }) =>
  tool.run({ values, onProgress, signal });

mountApp(root, { execute });
