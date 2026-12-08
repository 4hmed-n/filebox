import './style.css';
import './tools/index';
import { mountApp, type Executor } from './ui/app';
import { createWorkerExecutor } from './worker/executor';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('filebox: the #app element is missing from index.html');
}

const execute: Executor = createWorkerExecutor();

mountApp(root, { execute });

// Register the service worker for offline support.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  });
}
