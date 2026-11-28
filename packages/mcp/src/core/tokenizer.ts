// Token estimator — heuristic (~4 chars/token, adjusted for code density)
import type { TokenMetrics } from './types.js';

export function estimateTokens(text: string): number {
  if (!text) return 0;
  const codeSymbols = (text.match(/[{}()[\];=><|&]/g) ?? []).length;
  const ratio = codeSymbols / (text.length || 1);
  const charsPerToken = ratio > 0.05 ? 3.5 : 4;
  return Math.ceil(text.length / charsPerToken);
}

export function computeMetrics(before: string, after: string): TokenMetrics {
  const inputTokens = estimateTokens(before);
  const outputTokens = estimateTokens(after);
  const savedTokens = Math.max(0, inputTokens - outputTokens);
  const savedPercent =
    inputTokens > 0 ? Math.round((savedTokens / inputTokens) * 100) : 0;
  return { inputTokens, outputTokens, savedTokens, savedPercent };
}

export function formatMetricsHeader(
  detectedCount: number,
  metrics: TokenMetrics,
): string {
  const parts: string[] = [];
  if (detectedCount > 0) {
    parts.push(`${detectedCount} segredo${detectedCount !== 1 ? 's' : ''} protegido${detectedCount !== 1 ? 's' : ''}`);
  }
  if (metrics.savedPercent > 0) {
    parts.push(`${metrics.savedPercent}% tokens economizados`);
  }
  if (parts.length === 0) return '';
  return `[ContextShield: ${parts.join(' | ')}]\n`;
}
