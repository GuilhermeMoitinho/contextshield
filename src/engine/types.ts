// Core types for the ContextShield engine

export interface DetectorConfig {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  category: 'credentials' | 'personal' | 'network' | 'custom';
}

export interface MaskEntry {
  placeholder: string;
  originalValue: string;
  detectorId: string;
  revealed: boolean;
}

export type MaskMap = Map<string, MaskEntry>;

export interface AnonymizationResult {
  maskedText: string;
  maskMap: MaskMap;
  detectedCount: number;
  detectedByType: Record<string, number>;
}

export interface CompressionOptions {
  removeDuplicateLines: boolean;
  removeExtraWhitespace: boolean;
  minifyJson: boolean;
  removeTimestamps: boolean;
  truncateBase64: boolean;
}

export type OutputTemplate = 'plain' | 'xml' | 'markdown';

export interface ContextBlock {
  id: string;
  name: string;
  content: string;
  language?: string;
}

export interface TokenMetrics {
  inputTokens: number;
  outputTokens: number;
  savings: number;
  savingsPercent: number;
}

export interface CustomTerm {
  id: string;
  value: string;
  label: string;
}

export interface Preset {
  id: string;
  name: string;
  detectors: Record<string, boolean>;
  compressionOptions: CompressionOptions;
  customTerms: CustomTerm[];
  createdAt: number;
}
