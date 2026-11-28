import { useMemo, useState, useCallback, useEffect } from 'react';
import { Zap, FlaskConical } from 'lucide-react';
import { maskText } from '../engine/anonymizer';
import { compressContext } from '../engine/compressor';
import { compilePrompt } from '../engine/compiler';
import { computeMetrics } from '../engine/tokenizer';
import { CopyButton } from './ui/CopyButton';
import { MaskPanel } from './ui/MaskPanel';
import { MetricsBar } from './ui/MetricsBar';
import { BlockEditor } from './ui/BlockEditor';
import type { DetectorConfig, CompressionOptions, ContextBlock, MaskMap, CustomTerm, OutputTemplate } from '../engine/types';
import { EXAMPLE_INPUT } from '../data/example';

interface MaskViewProps {
  detectors: DetectorConfig[];
  compression: CompressionOptions;
  customTerms: CustomTerm[];
  onMaskMapUpdate?: (map: MaskMap) => void;
}

export function MaskView({ detectors, compression, customTerms, onMaskMapUpdate }: MaskViewProps) {
  const [blocks, setBlocks] = useState<ContextBlock[]>([
    { id: crypto.randomUUID(), name: 'Entrada', content: '' },
  ]);
  const [outputTemplate, setOutputTemplate] = useState<OutputTemplate>('plain');
  const [taskText, setTaskText] = useState('');
  const [showTask, setShowTask] = useState(false);
  const [copied, setCopied] = useState(false);

  // Keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        copyOutput();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const enabledDetectors = useMemo(
    () => new Set(detectors.filter((d) => d.enabled).map((d) => d.id)),
    [detectors],
  );

  const rawInput = useMemo(
    () => blocks.map((b) => b.content).join('\n\n'),
    [blocks],
  );

  const { maskedBlocks, maskMap, detectedCount } = useMemo(() => {
    const map: MaskMap = new Map();
    let totalDetected = 0;

    const maskedBlocks = blocks.map((block) => {
      const result = maskText(block.content, enabledDetectors, customTerms, map);
      totalDetected += result.detectedCount;
      return { ...block, content: result.maskedText };
    });

    // Notify parent with updated map
    return { maskedBlocks, maskMap: map, detectedCount: totalDetected };
  }, [blocks, enabledDetectors, customTerms]);

  // Bubble mask map up so UnmaskView can use it
  useEffect(() => {
    onMaskMapUpdate?.(maskMap);
  }, [maskMap, onMaskMapUpdate]);

  const compressedBlocks = useMemo(() => {
    return maskedBlocks.map((block) => ({
      ...block,
      content: compressContext(block.content, compression),
    }));
  }, [maskedBlocks, compression]);

  const finalOutput = useMemo(
    () => compilePrompt(compressedBlocks, outputTemplate, showTask ? taskText : undefined),
    [compressedBlocks, outputTemplate, taskText, showTask],
  );

  const metrics = useMemo(
    () => computeMetrics(rawInput, finalOutput),
    [rawInput, finalOutput],
  );

  const loadExample = () => {
    setBlocks([{ id: crypto.randomUUID(), name: 'Exemplo Real', content: EXAMPLE_INPUT }]);
  };

  const copyOutput = useCallback(async () => {
    if (!finalOutput) return;
    try {
      await navigator.clipboard.writeText(finalOutput);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = finalOutput;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [finalOutput]);

  const templates: { id: OutputTemplate; label: string; desc: string }[] = [
    { id: 'plain', label: 'Texto Limpo', desc: 'Sem formatação extra' },
    { id: 'xml', label: 'XML (Claude/Gemini)', desc: '<context> + <rules>' },
    { id: 'markdown', label: 'Markdown Técnico', desc: 'Headers + code fences' },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4 p-4">
      {/* Metrics */}
      <MetricsBar {...metrics} detectedCount={detectedCount} />

      {/* Main split */}
      <div className="flex-1 flex gap-4 min-h-0">
        {/* LEFT — Input */}
        <div className="flex-1 flex flex-col min-h-0 rounded-xl border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-surface-2 flex-shrink-0">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Entrada</span>
            <div className="flex items-center gap-2">
              {/* Template selector */}
              <select
                value={outputTemplate}
                onChange={(e) => setOutputTemplate(e.target.value as OutputTemplate)}
                className="text-xs bg-surface border border-border text-text-muted rounded px-2 py-1 focus:outline-none focus:border-emerald-500/50"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                onClick={loadExample}
                className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 px-2 py-1 rounded bg-sky-500/10 border border-sky-500/20 hover:border-sky-500/40 transition-colors"
              >
                <FlaskConical size={11} /> Carregar Exemplo
              </button>
            </div>
          </div>
          <BlockEditor blocks={blocks} onChange={setBlocks} />
        </div>

        {/* RIGHT — Output + Protection map */}
        <div className="flex-1 flex flex-col min-h-0 gap-3">
          {/* Output area */}
          <div className="flex-1 flex flex-col rounded-xl border border-emerald-500/20 bg-surface overflow-hidden min-h-0">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-emerald-500/20 bg-emerald-500/5 flex-shrink-0">
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Prompt Seguro</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowTask((v) => !v)}
                  className={`text-xs px-2 py-1 rounded border transition-colors ${
                    showTask
                      ? 'text-violet-300 border-violet-500/30 bg-violet-500/10'
                      : 'text-text-dim border-border hover:text-text-muted'
                  }`}
                >
                  + Task
                </button>
                <button
                  onClick={copyOutput}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                    copied
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-emerald-500 text-white border-transparent hover:bg-emerald-400'
                  }`}
                >
                  <Zap size={12} />
                  {copied ? 'Copiado!' : 'Copiar Prompt Seguro'}
                </button>
              </div>
            </div>

            {showTask && (
              <div className="border-b border-border px-4 py-2 flex-shrink-0">
                <input
                  value={taskText}
                  onChange={(e) => setTaskText(e.target.value)}
                  placeholder="Descreva a tarefa para a IA (opcional, incluído no template)..."
                  className="w-full text-sm bg-transparent text-text placeholder:text-text-dim focus:outline-none"
                />
              </div>
            )}

            <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-text leading-relaxed whitespace-pre-wrap break-all">
              {finalOutput || (
                <span className="text-text-dim">
                  O prompt seguro aparecerá aqui em tempo real...
                </span>
              )}
            </pre>
          </div>

          {/* Protection map */}
          <div className="flex-shrink-0">
            <MaskPanel maskMap={maskMap} detectedCount={detectedCount} />
          </div>
        </div>
      </div>
    </div>
  );
}
