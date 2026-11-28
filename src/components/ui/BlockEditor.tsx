import { useRef } from 'react';
import { Plus, Upload, Trash2, GripVertical } from 'lucide-react';
import type { ContextBlock } from '../../engine/types';

interface BlockEditorProps {
  blocks: ContextBlock[];
  onChange: (blocks: ContextBlock[]) => void;
}

function newBlock(): ContextBlock {
  return {
    id: crypto.randomUUID(),
    name: 'Novo Bloco',
    content: '',
  };
}

function guessLanguage(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    py: 'python', cs: 'csharp', json: 'json', md: 'markdown',
    log: 'log', sql: 'sql', sh: 'bash', yml: 'yaml', yaml: 'yaml',
    txt: 'text',
  };
  return map[ext] ?? 'text';
}

export function BlockEditor({ blocks, onChange }: BlockEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addBlock = () => onChange([...blocks, newBlock()]);

  const updateBlock = (id: string, patch: Partial<ContextBlock>) => {
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const removeBlock = (id: string) => {
    if (blocks.length === 1) {
      onChange([{ ...blocks[0], content: '' }]);
    } else {
      onChange(blocks.filter((b) => b.id !== id));
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    readFiles(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    readFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const readFiles = (files: File[]) => {
    const supported = files.filter((f) =>
      /\.(txt|md|json|cs|ts|tsx|js|jsx|py|log|sql|sh|yml|yaml)$/i.test(f.name),
    );
    if (supported.length === 0) return;

    const readers = supported.map((file) => {
      return new Promise<ContextBlock>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          resolve({
            id: crypto.randomUUID(),
            name: file.name,
            content: (e.target?.result as string) ?? '',
            language: guessLanguage(file.name),
          });
        };
        reader.readAsText(file, 'utf-8');
      });
    });

    Promise.all(readers).then((newBlocks) => {
      onChange([...blocks.filter((b) => b.content.trim()), ...newBlocks]);
    });
  };

  if (blocks.length === 1) {
    // Single block: show just a plain textarea without the block chrome
    return (
      <div
        className="relative flex-1 flex flex-col"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleFileDrop}
      >
        <textarea
          value={blocks[0].content}
          onChange={(e) => updateBlock(blocks[0].id, { content: e.target.value })}
          placeholder="Cole seu texto aqui — logs, código, JSONs, e-mails, documentos...

Ou arraste arquivos .txt .md .json .ts .py .log .cs"
          className="flex-1 w-full h-full min-h-[300px] resize-none bg-transparent text-sm font-mono text-text placeholder:text-text-dim leading-relaxed focus:outline-none p-4"
          spellCheck={false}
        />
        <div className="absolute bottom-2 right-2 flex gap-2 opacity-50 hover:opacity-100 transition-opacity">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text px-2 py-1 rounded bg-surface-2 border border-border"
          >
            <Upload size={11} /> Arquivo
          </button>
          <button
            onClick={addBlock}
            className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text px-2 py-1 rounded bg-surface-2 border border-border"
          >
            <Plus size={11} /> Bloco
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.json,.cs,.ts,.tsx,.js,.jsx,.py,.log,.sql,.sh,.yml,.yaml"
          className="hidden"
          onChange={handleFileInput}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 flex-1 overflow-y-auto">
      {blocks.map((block, idx) => (
        <div key={block.id} className="rounded-lg border border-border bg-surface overflow-hidden flex-shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 bg-surface-2 border-b border-border">
            <GripVertical size={12} className="text-text-dim cursor-grab" />
            <input
              value={block.name}
              onChange={(e) => updateBlock(block.id, { name: e.target.value })}
              className="flex-1 text-xs font-medium text-text bg-transparent focus:outline-none placeholder:text-text-dim"
              placeholder={`Bloco ${idx + 1}`}
            />
            <button
              onClick={() => removeBlock(block.id)}
              className="text-text-dim hover:text-red-400 transition-colors p-1 rounded"
            >
              <Trash2 size={12} />
            </button>
          </div>
          <textarea
            value={block.content}
            onChange={(e) => updateBlock(block.id, { content: e.target.value })}
            placeholder="Conteúdo deste bloco..."
            className="w-full min-h-[120px] resize-y bg-transparent text-sm font-mono text-text placeholder:text-text-dim leading-relaxed focus:outline-none p-3"
            spellCheck={false}
          />
        </div>
      ))}

      <div className="flex gap-2 flex-shrink-0">
        <button
          onClick={addBlock}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-border hover:border-emerald-500/50 hover:text-emerald-400 text-text-muted text-sm transition-colors"
        >
          <Plus size={14} /> Adicionar Bloco
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-border hover:border-sky-500/50 hover:text-sky-400 text-text-muted text-sm transition-colors"
        >
          <Upload size={14} /> Arquivo
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.json,.cs,.ts,.tsx,.js,.jsx,.py,.log,.sql,.sh,.yml,.yaml"
        className="hidden"
        onChange={handleFileInput}
      />
    </div>
  );
}
