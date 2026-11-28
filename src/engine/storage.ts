// Default detector configs & storage helpers
import type { DetectorConfig, CompressionOptions, CustomTerm, Preset } from './types';

export const DEFAULT_DETECTORS: DetectorConfig[] = [
  // Credentials
  { id: 'openai_key', label: 'OpenAI API Key', description: 'sk-...', enabled: true, category: 'credentials' },
  { id: 'aws_key', label: 'AWS Access Key', description: 'AKIA...', enabled: true, category: 'credentials' },
  { id: 'github_token', label: 'GitHub Token', description: 'ghp_...', enabled: true, category: 'credentials' },
  { id: 'jwt', label: 'JWT Token', description: 'eyJ...', enabled: true, category: 'credentials' },
  { id: 'connection_string', label: 'Connection String', description: 'mongodb://, postgres://, etc.', enabled: true, category: 'credentials' },
  { id: 'generic_token', label: 'Generic Secret/Token', description: 'api_key=..., token=...', enabled: true, category: 'credentials' },
  // Network
  { id: 'private_url', label: 'Private URL', description: 'localhost, 192.168.x.x, etc.', enabled: true, category: 'network' },
  { id: 'ipv4', label: 'IPv4 Address', description: '0.0.0.0 – 255.255.255.255', enabled: true, category: 'network' },
  { id: 'ipv6', label: 'IPv6 Address', description: 'Full IPv6 addresses', enabled: false, category: 'network' },
  // Personal
  { id: 'email', label: 'E-mail', description: 'user@domain.com', enabled: true, category: 'personal' },
  { id: 'cpf', label: 'CPF (BR)', description: '000.000.000-00', enabled: true, category: 'personal' },
  { id: 'cnpj', label: 'CNPJ (BR)', description: '00.000.000/0001-00', enabled: true, category: 'personal' },
  { id: 'phone', label: 'Telefone', description: '+55 (11) 99999-0000', enabled: true, category: 'personal' },
  { id: 'credit_card', label: 'Cartão de Crédito', description: 'Visa, Master, Amex, etc.', enabled: true, category: 'personal' },
];

export const DEFAULT_COMPRESSION: CompressionOptions = {
  removeDuplicateLines: true,
  removeExtraWhitespace: true,
  minifyJson: false,
  removeTimestamps: false,
  truncateBase64: true,
};

const STORAGE_KEYS = {
  PRESETS: 'cs_presets',
  HISTORY: 'cs_history_enabled',
  CUSTOM_TERMS: 'cs_custom_terms',
  DETECTORS: 'cs_detectors',
  COMPRESSION: 'cs_compression',
};

export function loadDetectors(): DetectorConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DETECTORS);
    if (!raw) return DEFAULT_DETECTORS;
    const saved: Record<string, boolean> = JSON.parse(raw);
    return DEFAULT_DETECTORS.map((d) => ({
      ...d,
      enabled: saved[d.id] ?? d.enabled,
    }));
  } catch {
    return DEFAULT_DETECTORS;
  }
}

export function saveDetectors(detectors: DetectorConfig[]): void {
  const map: Record<string, boolean> = {};
  for (const d of detectors) map[d.id] = d.enabled;
  localStorage.setItem(STORAGE_KEYS.DETECTORS, JSON.stringify(map));
}

export function loadCompression(): CompressionOptions {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.COMPRESSION);
    if (!raw) return DEFAULT_COMPRESSION;
    return { ...DEFAULT_COMPRESSION, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COMPRESSION;
  }
}

export function saveCompression(opts: CompressionOptions): void {
  localStorage.setItem(STORAGE_KEYS.COMPRESSION, JSON.stringify(opts));
}

export function loadCustomTerms(): CustomTerm[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_TERMS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomTerms(terms: CustomTerm[]): void {
  localStorage.setItem(STORAGE_KEYS.CUSTOM_TERMS, JSON.stringify(terms));
}

export function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRESETS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function savePresets(presets: Preset[]): void {
  localStorage.setItem(STORAGE_KEYS.PRESETS, JSON.stringify(presets));
}

export function clearAll(): void {
  for (const key of Object.values(STORAGE_KEYS)) {
    localStorage.removeItem(key);
  }
}
