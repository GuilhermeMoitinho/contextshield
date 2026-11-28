import { useState } from 'react';
import { Eye, EyeOff, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react';
import type { MaskMap } from '../../engine/types';
import { CopyButton } from './CopyButton';

const DETECTOR_LABELS: Record<string, string> = {
  openai_key: 'OpenAI Key',
  aws_key: 'AWS Key',
  github_token: 'GitHub Token',
  jwt: 'JWT',
  connection_string: 'Connection String',
  generic_token: 'Secret/Token',
  private_url: 'Private URL',
  ipv4: 'IPv4',
  ipv6: 'IPv6',
  email: 'E-mail',
  cpf: 'CPF',
  cnpj: 'CNPJ',
  phone: 'Telefone',
  credit_card: 'Cartão',
  custom: 'Customizado',
};

const CATEGORY_COLORS: Record<string, string> = {
  openai_key: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
  aws_key: 'text-orange-400 bg-orange-400/10 border-orange-400/20',
  github_token: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
  jwt: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
  connection_string: 'text-red-400 bg-red-400/10 border-red-400/20',
  generic_token: 'text-orange-300 bg-orange-300/10 border-orange-300/20',
  private_url: 'text-sky-400 bg-sky-400/10 border-sky-400/20',
  ipv4: 'text-sky-300 bg-sky-300/10 border-sky-300/20',
  ipv6: 'text-sky-300 bg-sky-300/10 border-sky-300/20',
  email: 'text-violet-400 bg-violet-400/10 border-violet-400/20',
  cpf: 'text-pink-400 bg-pink-400/10 border-pink-400/20',
  cnpj: 'text-pink-300 bg-pink-300/10 border-pink-300/20',
  phone: 'text-rose-400 bg-rose-400/10 border-rose-400/20',
  credit_card: 'text-red-500 bg-red-500/10 border-red-500/20',
  custom: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
};

interface MaskPanelProps {
  maskMap: MaskMap;
  detectedCount: number;
}

export function MaskPanel({ maskMap, detectedCount }: MaskPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  const entries = Array.from(maskMap.entries());

  const toggleReveal = (placeholder: string) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(placeholder)) next.delete(placeholder);
      else next.add(placeholder);
      return next;
    });
  };

  if (detectedCount === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4 text-center">
        <p className="text-sm text-text-muted">Nenhum item sensível detectado</p>
        <p className="text-xs text-text-dim mt-1">Digite ou cole texto para análise</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-white/5 transition-colors"
      >
        <AlertTriangle size={14} className="text-amber-400 flex-shrink-0" />
        <span className="text-sm font-semibold text-amber-300 flex-1">
          {detectedCount} item{detectedCount !== 1 ? 's' : ''} sensível{detectedCount !== 1 ? 'is' : ''} protegido{detectedCount !== 1 ? 's' : ''}
        </span>
        {expanded ? (
          <ChevronDown size={14} className="text-text-muted" />
        ) : (
          <ChevronRight size={14} className="text-text-muted" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-amber-500/20 divide-y divide-border/50 max-h-72 overflow-y-auto">
          {entries.map(([placeholder, entry]) => {
            const isRevealed = revealed.has(placeholder);
            const colorClass = CATEGORY_COLORS[entry.detectorId] ?? CATEGORY_COLORS.custom;

            return (
              <div key={placeholder} className="flex items-center gap-2 px-4 py-2.5 hover:bg-white/3 group">
                <span
                  className={`text-xs px-1.5 py-0.5 rounded border font-mono flex-shrink-0 ${colorClass}`}
                >
                  {DETECTOR_LABELS[entry.detectorId] ?? entry.detectorId}
                </span>
                <code className="text-xs font-mono text-emerald-300 flex-shrink-0 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                  {placeholder}
                </code>
                <span className="flex-1 text-xs font-mono text-text-muted truncate">
                  {isRevealed ? (
                    <span className="text-amber-300">{entry.originalValue}</span>
                  ) : (
                    '•'.repeat(Math.min(entry.originalValue.length, 20))
                  )}
                </span>
                <button
                  onClick={() => toggleReveal(placeholder)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-text-dim hover:text-text-muted p-1 rounded"
                  title={isRevealed ? 'Ocultar' : 'Revelar'}
                >
                  {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
                <CopyButton text={placeholder} size="sm" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
