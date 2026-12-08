/**
 * Web Worker runner for filebox tools.
 *
 * Runs tool `run()` implementations off the main thread so heavy work (PDF
 * manipulation, image processing, large diffs) does not block the UI.
 *
 * Communication protocol:
 *  - Main thread sends: { toolId, values }
 *  - Worker responds with: { type: 'progress', fraction, label } or
 *    { type: 'result', payload } or { type: 'error', message }
 *
 * The worker imports the tool registry and all tools at startup, then looks up
 * the requested tool by id for each run.
 */

import type { InputValue, ToolResult } from '../types';

interface RunRequest {
  toolId: string;
  values: Record<string, InputValue>;
}

interface ProgressMessage {
  type: 'progress';
  fraction: number;
  label?: string;
}

interface ResultMessage {
  type: 'result';
  payload: ToolResult;
}

interface ErrorMessage {
  type: 'error';
  message: string;
}

// Import the registry and all tools so they are available in the worker.
import('../tools/index').catch((error) => {
  console.error('Failed to load tools in worker:', error);
});

import { getTool } from '../registry';

self.onmessage = async (event: MessageEvent<RunRequest>) => {
  const { toolId, values } = event.data;
  const tool = getTool(toolId);

  if (!tool) {
    const message: ErrorMessage = { type: 'error', message: `Tool "${toolId}" not found.` };
    self.postMessage(message);
    return;
  }

  const controller = new AbortController();
  const onProgress = (fraction: number, label?: string): void => {
    const message: ProgressMessage = { type: 'progress', fraction, label };
    self.postMessage(message);
  };

  try {
    const payload = await tool.run({ values, onProgress, signal: controller.signal });
    const message: ResultMessage = { type: 'result', payload };
    self.postMessage(message);
  } catch (error) {
    const message: ErrorMessage = {
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(message);
  }
};
