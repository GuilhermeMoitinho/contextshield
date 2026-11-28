// Token estimation heuristic (~4 chars/token, adjusted for code)
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Code tends to be more token-dense; use ~3.5 chars/token for code-like content
  const codeChars = (text.match(/[{}()[\];=><]/g) || []).length;
  const totalChars = text.length;
  const codeFraction = codeChars / (totalChars || 1);
  const charsPerToken = codeFraction > 0.05 ? 3.5 : 4;
  return Math.ceil(totalChars / charsPerToken);
}

export function computeMetrics(before: string, after: string) {
  const inputTokens = estimateTokens(before);
  const outputTokens = estimateTokens(after);
  const savings = inputTokens - outputTokens;
  const savingsPercent = inputTokens > 0 ? Math.round((savings / inputTokens) * 100) : 0;
  return { inputTokens, outputTokens, savings, savingsPercent };
}
