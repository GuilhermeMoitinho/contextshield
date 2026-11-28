import { useState, useCallback, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { unmaskText } from '../engine/anonymizer';
import { CopyButton } from './ui/CopyButton';
import type { MaskMap } from '../engine/types';

interface UnmaskViewProps {
  maskMap: MaskMap;
}

export function UnmaskView({ maskMap }: UnmaskViewProps) {
  const [aiResponse, setAiResponse] = useState('');
  const [restored, setRestored] = useState('');

  useEffect(() => {
    if (!aiResponse.trim() || maskMap.size === 0) {
      setRestored(aiResponse);
      return;
    }
    setRestored(unmaskText(aiResponse, maskMap));
  }, [aiResponse, maskMap]);

  const hasMap = maskMap.size > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 gap-4">
      {!hasMap && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-300 text-center">
          ⚠️ Nenhum mapa de proteção ativo. Vá para a aba{' '}
          <strong>Preparar & Proteger</strong> e processe um texto primeiro.
        </div>
      )}

      <div className="flex-1 flex gap-4 min-h-0">
        {/* AI Response input */}
        <div className="flex-1 flex flex-col min-h-0 rounded-xl border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-surface-2 flex-shrink-0">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Resposta da IA</span>
            <span className="text-xs text-text-dim">(com placeholders)</span>
          </div>
          <textarea
            value={aiResponse}
            onChange={(e) => setAiResponse(e.target.value)}
            placeholder={`Cole aqui a resposta que a IA gerou.

Exemplo:
"O problema está na conexão com {{CONN_STR_1}}.
O usuário {{EMAIL_1}} relatou o erro às {{TS}}..."`}
            className="flex-1 resize-none bg-transparent text-sm font-mono text-text placeholder:text-text-dim leading-relaxed focus:outline-none p-4"
            spellCheck={false}
          />
        </div>

        {/* Restored output */}
        <div className="flex-1 flex flex-col min-h-0 rounded-xl border border-emerald-500/20 bg-surface overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-emerald-500/20 bg-emerald-500/5 flex-shrink-0">
            <div className="flex items-center gap-2">
              <RefreshCw size={12} className="text-emerald-400" />
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Restaurado</span>
            </div>
            <CopyButton text={restored} label="Copiar" size="sm" />
          </div>
          <pre className="flex-1 overflow-auto p-4 text-sm font-mono text-text leading-relaxed whitespace-pre-wrap break-words">
            {restored || (
              <span className="text-text-dim">
                O texto restaurado aparecerá aqui...
              </span>
            )}
          </pre>
        </div>
      </div>

      {/* Map reference */}
      {hasMap && (
        <div className="flex-shrink-0">
          <p className="text-xs text-text-muted mb-2 font-medium">
            Mapa ativo — {maskMap.size} placeholder{maskMap.size !== 1 ? 's' : ''} disponíve{maskMap.size !== 1 ? 'is' : 'l'}:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(maskMap.entries()).map(([ph]) => (
              <code
                key={ph}
                className="text-xs font-mono bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded"
              >
                {ph}
              </code>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
