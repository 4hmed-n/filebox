import './style.css';
import './tools/index';
import { mountApp, type Executor } from './ui/app';
import { createWorkerExecutor } from './worker/executor';
import { Background3D } from './ui/background3d';
import { PremiumAnimations } from './ui/animations';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('filebox: the #app element is missing from index.html');
}

const execute: Executor = createWorkerExecutor();

mountApp(root, { execute });

// premium 3D background
const bgContainer = document.createElement('div');
bgContainer.id = 'bg-3d';
document.body.insertBefore(bgContainer, document.body.firstChild);

try {
  new Background3D(bgContainer, {
    particleCount: 1500,
    particleSize: 2.5,
    speed: 0.4,
    interactive: true,
    colorScheme: 'blue',
  });
} catch (err) {
  // WebGL might not be available, just skip the 3D background
  console.warn('3D background unavailable:', err);
}

// premium animations
const animations = new PremiumAnimations();

// wait for DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => animations.initAll());
} else {
  animations.initAll();
}

// Register the service worker for offline support.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  });
}
