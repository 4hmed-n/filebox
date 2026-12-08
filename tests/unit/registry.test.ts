import { beforeEach, describe, expect, it } from 'vitest';
import { clearRegistry, getTool, listToolIds, listTools, register, toolCount } from '../../src/registry';
import type { ToolPlugin } from '../../src/types';

function stubPlugin(id: string): ToolPlugin {
  return {
    id,
    title: id,
    description: 'stub',
    inputs: [],
    run: async () => ({ files: [], summary: 'ok' }),
  };
}

describe('plugin registry', () => {
  beforeEach(() => {
    clearRegistry();
  });

  it('starts empty', () => {
    expect(toolCount()).toBe(0);
    expect(listTools()).toEqual([]);
  });

  it('registers a plugin and looks it up by id', () => {
    const plugin = stubPlugin('demo');
    expect(register(plugin)).toBe(plugin);
    expect(getTool('demo')).toBe(plugin);
    expect(toolCount()).toBe(1);
  });

  it('preserves registration order', () => {
    register(stubPlugin('a'));
    register(stubPlugin('b'));
    register(stubPlugin('c'));
    expect(listToolIds()).toEqual(['a', 'b', 'c']);
    expect(listTools().map((tool) => tool.id)).toEqual(['a', 'b', 'c']);
  });

  it('rejects a duplicate id', () => {
    register(stubPlugin('a'));
    expect(() => register(stubPlugin('a'))).toThrow(/already registered/);
    expect(toolCount()).toBe(1);
  });

  it('rejects an empty id and a plugin without run()', () => {
    expect(() => register({ ...stubPlugin('x'), id: '' })).toThrow(/non-empty id/);
    expect(() => register({ ...stubPlugin('y'), run: undefined as unknown as ToolPlugin['run'] })).toThrow(/run\(\)/);
  });

  it('returns undefined for an unknown id', () => {
    expect(getTool('nope')).toBeUndefined();
  });
});
