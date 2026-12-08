import type { Executor } from '../ui/app';
import type { ToolResult } from '../types';

/**
 * Web Worker executor.
 *
 * Spawns a worker per run (to avoid stale state), sends the tool id and values,
 * and returns a promise that resolves with the result or rejects with an error.
 * Progress updates are forwarded to the caller's onProgress callback.
 *
 * The worker is terminated when the run completes or is cancelled.
 */
export function createWorkerExecutor(): Executor {
  return async ({ tool, values, onProgress, signal }) => {
    return new Promise<ToolResult>((resolve, reject) => {
      const worker = new Worker(new URL('./runner.ts', import.meta.url), { type: 'module' });

      const cleanup = (): void => {
        worker.terminate();
        signal.removeEventListener('abort', onAbort);
      };

      const onAbort = (): void => {
        worker.terminate();
        reject(new DOMException('Cancelled', 'AbortError'));
      };

      signal.addEventListener('abort', onAbort);

      worker.onmessage = (event: MessageEvent) => {
        const message = event.data;
        if (message.type === 'progress') {
          onProgress(message.fraction, message.label);
        } else if (message.type === 'result') {
          cleanup();
          resolve(message.payload);
        } else if (message.type === 'error') {
          cleanup();
          reject(new Error(message.message));
        }
      };

      worker.onerror = (error: ErrorEvent) => {
        cleanup();
        reject(new Error(error.message ?? 'Worker error'));
      };

      worker.postMessage({ toolId: tool.id, values });
    });
  };
}
