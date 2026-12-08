import type { ToolPlugin } from './types';

/**
 * The plugin registry.
 *
 * Tools register themselves here at import time; the UI never imports a tool
 * module directly. It only ever asks this module what exists, and builds
 * itself from the returned plugin declarations.
 *
 * Registration order is preserved, so the tool list is stable and predictable
 * (`src/tools/index.ts` fixes the import order).
 */

const tools = new Map<string, ToolPlugin>();

/** Register a plugin. Throws on an empty or duplicate id. */
export function register(plugin: ToolPlugin): ToolPlugin {
  if (typeof plugin.id !== 'string' || plugin.id.length === 0) {
    throw new Error('A tool plugin must have a non-empty id.');
  }
  if (tools.has(plugin.id)) {
    throw new Error(`A tool with id "${plugin.id}" is already registered.`);
  }
  if (typeof plugin.run !== 'function') {
    throw new Error(`Tool "${plugin.id}" must expose a run() function.`);
  }
  tools.set(plugin.id, plugin);
  return plugin;
}

/** Look a plugin up by id. */
export function getTool(id: string): ToolPlugin | undefined {
  return tools.get(id);
}

/** Every registered plugin, in registration order. */
export function listTools(): readonly ToolPlugin[] {
  return [...tools.values()];
}

/** Registered plugin ids, in registration order. */
export function listToolIds(): string[] {
  return [...tools.keys()];
}

/** Number of registered plugins. */
export function toolCount(): number {
  return tools.size;
}

/**
 * Remove every plugin. Only used by tests so each test file can start from a
 * known registry state.
 */
export function clearRegistry(): void {
  tools.clear();
}
