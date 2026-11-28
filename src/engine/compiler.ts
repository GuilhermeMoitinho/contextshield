// Prompt Compiler - assembles multi-block output in chosen template
import type { ContextBlock, OutputTemplate } from './types';

function detectLanguage(block: ContextBlock): string {
  if (block.language) return block.language;
  const name = block.name.toLowerCase();
  if (name.includes('.ts') || name.includes('typescript')) return 'typescript';
  if (name.includes('.js') || name.includes('javascript')) return 'javascript';
  if (name.includes('.py') || name.includes('python')) return 'python';
  if (name.includes('.json') || name.includes('json')) return 'json';
  if (name.includes('.md') || name.includes('markdown')) return 'markdown';
  if (name.includes('.cs') || name.includes('csharp')) return 'csharp';
  if (name.includes('.log') || name.includes('log')) return 'log';
  if (name.includes('.sql') || name.includes('sql')) return 'sql';
  return 'text';
}

export function compilePrompt(
  blocks: ContextBlock[],
  template: OutputTemplate,
  task?: string,
): string {
  if (blocks.length === 0) return '';

  if (template === 'plain') {
    return blocks.map((b) => b.content).join('\n\n---\n\n');
  }

  if (template === 'xml') {
    const contextParts = blocks
      .map(
        (b) =>
          `<context name="${escapeXml(b.name)}">\n${b.content}\n</context>`,
      )
      .join('\n\n');

    const rules = `<rules>
  <rule>Treat all {{PLACEHOLDER}} tokens as stand-ins for real values. Do not guess their contents.</rule>
  <rule>Provide responses using the same placeholder format when referencing sensitive data.</rule>
  <rule>Focus exclusively on the technical content provided in the context blocks.</rule>
</rules>`;

    const taskBlock = task
      ? `\n\n<task>\n${task}\n</task>`
      : '';

    return `${rules}\n\n${contextParts}${taskBlock}`;
  }

  if (template === 'markdown') {
    return blocks
      .map((b) => {
        const lang = detectLanguage(b);
        return `## ${b.name}\n\n\`\`\`${lang}\n${b.content}\n\`\`\``;
      })
      .join('\n\n');
  }

  return blocks.map((b) => b.content).join('\n\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
