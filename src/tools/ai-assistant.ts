// ai chat interface for filebox
// you can type commands like "merge these pdfs" or "resize images to 800px"
// super experimental, probably buggy af

import { register, listTools, getTool } from '../registry';
import { type ToolPlugin, ToolError } from '../types';
import { getFiles, getText, throwIfAborted } from '../lib/values';

// simple command parser - not real NLP lol
function parseCommand(text: string): { toolId: string | null; params: Record<string, any> } {
  const lower = text.toLowerCase();

  // try to match tool names
  const tools = listTools();

  for (const tool of tools) {
    if (lower.includes(tool.title.toLowerCase()) || lower.includes(tool.id)) {
      // found a tool, now extract params
      const params: Record<string, any> = {};

      // extract numbers
      const numbers = text.match(/\d+/g);
      if (numbers) params.size = parseInt(numbers[0]);

      // extract file types
      if (lower.includes('pdf')) params.fileType = 'pdf';
      if (lower.includes('image') || lower.includes('jpg') || lower.includes('png')) params.fileType = 'image';

      return { toolId: tool.id, params };
    }
  }

  return { toolId: null, params: {} };
}

export const aiAssistant: ToolPlugin = {
  id: 'ai-assistant',
  title: 'AI Assistant',
  category: 'Experimental',
  description: 'Type natural language commands like "merge these pdfs" or "resize images to 800px". Very experimental!',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'Files (optional)',
      accept: '*/*',
      multiple: true,
    },
    {
      type: 'textarea',
      name: 'command',
      label: 'Type your command',
      rows: 2,
      placeholder: 'e.g., "merge these pdfs" or "resize images to 800px"',
    },
  ],
  async run(ctx) {
    const command = getText(ctx, 'command');
    if (!command.trim()) {
      throw new ToolError('Please type a command');
    }

    throwIfAborted(ctx.signal);

    const { toolId, params } = parseCommand(command);

    if (!toolId) {
      return {
        files: [],
        summary: `Couldn't understand: "${command}". Try mentioning a tool name like "merge", "resize", "convert", etc.`,
      };
    }

    const tool = getTool(toolId);
    if (!tool) {
      return {
        files: [],
        summary: `Found tool "${toolId}" but couldn't load it. Sorry!`,
      };
    }

    // try to run the tool with extracted params
    // this is super hacky and probably wont work half the time
    try {
      const result = await tool.run({
        values: { ...params, files: ctx.values['files'] },
        onProgress: ctx.onProgress,
        signal: ctx.signal,
      });

      return {
        ...result,
        summary: `[AI] Used ${tool.title}: ${result.summary}`,
      };
    } catch (err) {
      return {
        files: [],
        summary: `[AI] Tried to use ${tool.title} but it failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};

register(aiAssistant);
