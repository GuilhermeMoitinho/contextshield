import { useState } from 'react';
import { Plus, Trash2, Save, Download, Upload, AlertTriangle } from 'lucide-react';
import { Toggle } from './ui/Toggle';
import type { DetectorConfig, CompressionOptions, CustomTerm, Preset } from '../engine/types';
import { DEFAULT_DETECTORS, DEFAULT_COMPRESSION } from '../engine/storage';

interface RulesViewProps {
  detectors: DetectorConfig[];
  onDetectorsChange: (d: DetectorConfig[]) => void;
  compression: CompressionOptions;
  onCompressionChange: (c: CompressionOptions) => void;
  customTerms: CustomTerm[];
  onCustomTermsChange: (t: CustomTerm[]) => void;
  presets: Preset[];
  onPresetsChange: (p: Preset[]) => void;
  onClearAll: () => void;
}

const CATEGORIES = [
  { id: 'credentials', label: '🔑 Credenciais & Dev' },
  { id: 'network', label: '🌐 Rede' },
  { id: 'personal', label: '👤 Dados Pessoais' },
] as const;

export function RulesView({
  detectors,
  onDetectorsChange,
  compression,
  onCompressionChange,
  customTerms,
  onCustomTermsChange,
  presets,
  onPresetsChange,
  onClearAll,
}: RulesViewProps) {
  const [newTerm, setNewTerm] = useState('');
  const [newTermLabel, setNewTermLabel] = useState('');
  const [presetName, setPresetName] = useState('');
  const [showPanic, setShowPanic] = useState(false);

  const toggleDetector = (id: string) => {
    onDetectorsChange(
      detectors.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d)),
    );
  };

  const addCustomTerm = () => {
    const val = newTerm.trim();
    if (!val) return;
    onCustomTermsChange([
      ...customTerms,
      {
        id: crypto.randomUUID(),
        value: val,
        label: newTermLabel.trim() || val,
      },
    ]);
    setNewTerm('');
    setNewTermLabel('');
  };

  const removeTerm = (id: string) => {
    onCustomTermsChange(customTerms.filter((t) => t.id !== id));
  };

  const savePreset = () => {
    const name = presetName.trim() || `Preset ${presets.length + 1}`;
    const preset: Preset = {
      id: crypto.randomUUID(),
      name,
      detectors: Object.fromEntries(detectors.map((d) => [d.id, d.enabled])),
      compressionOptions: compression,
      customTerms,
      createdAt: Date.now(),
    };
    onPresetsChange([...presets, preset]);
    setPresetName('');
  };

  const loadPreset = (preset: Preset) => {
    onDetectorsChange(
      detectors.map((d) => ({
        ...d,
        enabled: preset.detectors[d.id] ?? d.enabled,
      })),
    );
    onCompressionChange(preset.compressionOptions);
    onCustomTermsChange(preset.customTerms);
  };

  const removePreset = (id: string) => {
    onPresetsChange(presets.filter((p) => p.id !== id));
  };

  const resetDefaults = () => {
    onDetectorsChange(DEFAULT_DETECTORS);
    onCompressionChange(DEFAULT_COMPRESSION);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Detectors */}
        <div className="md:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text uppercase tracking-wider">Detectores de Dados Sensíveis</h2>
            <button
              onClick={resetDefaults}
              className="text-xs text-text-muted hover:text-text px-2 py-1 rounded border border-border bg-surface-2"
            >
              Restaurar Padrões
            </button>
          </div>

          {CATEGORIES.map((cat) => {
            const catDetectors = detectors.filter((d) => d.category === cat.id);
            return (
              <div key={cat.id} className="rounded-xl border border-border bg-surface p-4">
                <h3 className="text-xs font-semibold text-text-muted mb-3">{cat.label}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {catDetectors.map((d) => (
                    <Toggle
                      key={d.id}
                      checked={d.enabled}
                      onChange={() => toggleDetector(d.id)}
                      label={d.label}
                      description={d.description}
                      size="sm"
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Compression */}
        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-bold text-text uppercase tracking-wider mb-1">Compressor de Contexto</h2>
          <Toggle
            checked={compression.removeDuplicateLines}
            onChange={(v) => onCompressionChange({ ...compression, removeDuplicateLines: v })}
            label="Remover linhas duplicadas consecutivas"
            description="Ideal para logs repetidos"
            size="sm"
          />
          <Toggle
            checked={compression.removeExtraWhitespace}
            onChange={(v) => onCompressionChange({ ...compression, removeExtraWhitespace: v })}
            label="Remover espaços extras"
            description="Trailing spaces + linhas em branco excessivas"
            size="sm"
          />
          <Toggle
            checked={compression.minifyJson}
            onChange={(v) => onCompressionChange({ ...compression, minifyJson: v })}
            label="Compactar JSON"
            description="Minifica e remove chaves null/vazias"
            size="sm"
          />
          <Toggle
            checked={compression.removeTimestamps}
            onChange={(v) => onCompressionChange({ ...compression, removeTimestamps: v })}
            label="Remover timestamps de logs"
            description="ISO 8601, syslog, unix epoch"
            size="sm"
          />
          <Toggle
            checked={compression.truncateBase64}
            onChange={(v) => onCompressionChange({ ...compression, truncateBase64: v })}
            label="Truncar strings Base64 longas"
            description="Substitui por [BASE64_OMITTED]"
            size="sm"
          />
        </div>

        {/* Custom Terms */}
        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-bold text-text uppercase tracking-wider">Termos Customizados</h2>
          <p className="text-xs text-text-muted">Nomes de empresas, clientes ou projetos que devem ser mascarados.</p>

          <div className="flex flex-col gap-2">
            <input
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustomTerm()}
              placeholder="Termo a mascarar (ex: Acme Corp)"
              className="w-full text-sm bg-surface-2 border border-border rounded-lg px-3 py-2 text-text placeholder:text-text-dim focus:outline-none focus:border-emerald-500/50"
            />
            <input
              value={newTermLabel}
              onChange={(e) => setNewTermLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustomTerm()}
              placeholder="Label do placeholder (ex: CLIENTE_1)"
              className="w-full text-sm bg-surface-2 border border-border rounded-lg px-3 py-2 text-text placeholder:text-text-dim focus:outline-none focus:border-emerald-500/50"
            />
            <button
              onClick={addCustomTerm}
              className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-sm font-medium transition-colors"
            >
              <Plus size={14} /> Adicionar Termo
            </button>
          </div>

          {customTerms.length > 0 && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {customTerms.map((t) => (
                <div key={t.id} className="flex items-center gap-2 bg-surface-2 rounded-lg px-3 py-2 border border-border group">
                  <span className="flex-1 text-sm text-text truncate">{t.value}</span>
                  <span className="text-xs text-emerald-400/70 font-mono">
                    {t.label !== t.value && t.label}
                  </span>
                  <button
                    onClick={() => removeTerm(t.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-text-dim hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Presets */}
        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-bold text-text uppercase tracking-wider">Presets</h2>
          <div className="flex gap-2">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && savePreset()}
              placeholder="Nome do preset..."
              className="flex-1 text-sm bg-surface-2 border border-border rounded-lg px-3 py-2 text-text placeholder:text-text-dim focus:outline-none focus:border-emerald-500/50"
            />
            <button
              onClick={savePreset}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-text-muted hover:text-text text-sm transition-colors"
            >
              <Save size={13} /> Salvar
            </button>
          </div>

          {presets.length > 0 ? (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {presets.map((p) => (
                <div key={p.id} className="flex items-center gap-2 bg-surface-2 rounded-lg px-3 py-2 border border-border group">
                  <span className="flex-1 text-sm text-text">{p.name}</span>
                  <button
                    onClick={() => loadPreset(p)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-sky-400 hover:text-sky-300 transition-opacity"
                  >
                    Carregar
                  </button>
                  <button
                    onClick={() => removePreset(p.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-text-dim hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-dim text-center py-4">Nenhum preset salvo</p>
          )}
        </div>

        {/* Panic Button */}
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-red-400" />
            <h2 className="text-sm font-bold text-red-400 uppercase tracking-wider">Zona de Perigo</h2>
          </div>
          <p className="text-xs text-text-muted">
            Remove todos os dados salvos: presets, termos customizados, configurações e histórico de sessão.
          </p>
          {!showPanic ? (
            <button
              onClick={() => setShowPanic(true)}
              className="w-full py-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-medium transition-colors"
            >
              🗑️ Limpar Tudo (Panic Button)
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-red-300 font-medium">Tem certeza? Esta ação não pode ser desfeita.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { onClearAll(); setShowPanic(false); }}
                  className="flex-1 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-medium transition-colors"
                >
                  Confirmar
                </button>
                <button
                  onClick={() => setShowPanic(false)}
                  className="flex-1 py-2 rounded-lg border border-border text-text-muted hover:text-text text-sm transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
