import { TrendingDown, Hash } from 'lucide-react';

interface MetricsBarProps {
  inputTokens: number;
  outputTokens: number;
  savings: number;
  savingsPercent: number;
  detectedCount: number;
}

export function MetricsBar({
  inputTokens,
  outputTokens,
  savings,
  savingsPercent,
  detectedCount,
}: MetricsBarProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {/* Token metrics */}
      <div className="flex items-center gap-3 bg-surface rounded-lg border border-border px-4 py-2.5 flex-1 min-w-0">
        <Hash size={14} className="text-text-muted flex-shrink-0" />
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-text">
            {inputTokens.toLocaleString('pt-BR')}
          </span>
          <span className="text-xs text-text-muted">tokens antes</span>
        </div>
        <div className="w-px h-4 bg-border flex-shrink-0" />
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-emerald-400">
            {outputTokens.toLocaleString('pt-BR')}
          </span>
          <span className="text-xs text-text-muted">depois</span>
        </div>
      </div>

      {/* Savings */}
      <div
        className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 flex-shrink-0 transition-colors ${
          savings > 0
            ? 'bg-emerald-500/10 border-emerald-500/30'
            : 'bg-surface border-border'
        }`}
      >
        <TrendingDown
          size={14}
          className={savings > 0 ? 'text-emerald-400' : 'text-text-muted'}
        />
        <span
          className={`text-sm font-bold ${
            savings > 0 ? 'text-emerald-400' : 'text-text-muted'
          }`}
        >
          {savingsPercent > 0 ? `-${savingsPercent}%` : '0%'}
        </span>
        {savings > 0 && (
          <span className="text-xs text-emerald-500/80">
            ({savings.toLocaleString('pt-BR')} tokens poupados)
          </span>
        )}
      </div>

      {/* Detected items */}
      {detectedCount > 0 && (
        <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5 flex-shrink-0">
          <span className="text-sm font-bold text-amber-400">{detectedCount}</span>
          <span className="text-xs text-amber-500/80">item{detectedCount !== 1 ? 's' : ''} protegido{detectedCount !== 1 ? 's' : ''}</span>
        </div>
      )}
    </div>
  );
}
