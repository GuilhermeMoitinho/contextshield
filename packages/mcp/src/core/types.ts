// Core types shared across all modules

export interface DetectorPattern {
  id: string;
  prefix: string;
  pattern: RegExp;
  captureGroup?: number; // if set, only the captured group is masked
}

export interface VaultEntry {
  placeholder: string;
  originalValue: string;
  detectorId: string;
  maskedPreview: string; // e.g. sk-***9f
}

/** In-memory vault for a session */
export class Vault {
  private map = new Map<string, VaultEntry>(); // placeholder -> entry
  private reverseMap = new Map<string, string>(); // originalValue -> placeholder
  private counters = new Map<string, number>(); // prefix -> counter

  allocatePlaceholder(prefix: string, originalValue: string, detectorId: string): string {
    const existing = this.reverseMap.get(originalValue);
    if (existing) return existing;

    const count = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, count);
    const placeholder = `{{${prefix}_${count}}}`;

    const entry: VaultEntry = {
      placeholder,
      originalValue,
      detectorId,
      maskedPreview: maskPreview(originalValue),
    };
    this.map.set(placeholder, entry);
    this.reverseMap.set(originalValue, placeholder);
    return placeholder;
  }

  get(placeholder: string): VaultEntry | undefined {
    return this.map.get(placeholder);
  }

  getAll(): VaultEntry[] {
    return Array.from(this.map.values());
  }

  size(): number {
    return this.map.size;
  }

  /** Restore all placeholders in a string. Never returns secrets — only write to disk. */
  restore(text: string): string {
    let result = text;
    // Sort by length desc to avoid partial replacement
    const entries = Array.from(this.map.values()).sort(
      (a, b) => b.placeholder.length - a.placeholder.length,
    );
    for (const entry of entries) {
      result = result.split(entry.placeholder).join(entry.originalValue);
    }
    return result;
  }

  clear(): void {
    this.map.clear();
    this.reverseMap.clear();
    this.counters.clear();
  }
}

function maskPreview(value: string): string {
  if (value.length <= 6) return '*'.repeat(value.length);
  return value.slice(0, 3) + '***' + value.slice(-3);
}

export interface AnonymizeResult {
  text: string;
  detectedCount: number;
  byType: Record<string, number>;
}

export interface CompressionOptions {
  removeDuplicateLines?: boolean;
  removeExtraWhitespace?: boolean;
  removeTimestamps?: boolean;
  truncateBase64?: boolean;
}

export interface TokenMetrics {
  inputTokens: number;
  outputTokens: number;
  savedTokens: number;
  savedPercent: number;
}
