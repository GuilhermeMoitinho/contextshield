import { useState, useEffect, useMemo } from 'react';
import { NavBar } from './components/NavBar';
import { MaskView } from './components/MaskView';
import { UnmaskView } from './components/UnmaskView';
import { RulesView } from './components/RulesView';
import { maskText } from './engine/anonymizer';
import type { DetectorConfig, CompressionOptions, CustomTerm, Preset, MaskMap } from './engine/types';
import {
  loadDetectors, saveDetectors,
  loadCompression, saveCompression,
  loadCustomTerms, saveCustomTerms,
  loadPresets, savePresets,
  clearAll,
} from './engine/storage';

type Tab = 'mask' | 'unmask' | 'rules';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('mask');
  const [detectors, setDetectors] = useState<DetectorConfig[]>(loadDetectors);
  const [compression, setCompression] = useState<CompressionOptions>(loadCompression);
  const [customTerms, setCustomTerms] = useState<CustomTerm[]>(loadCustomTerms);
  const [presets, setPresets] = useState<Preset[]>(loadPresets);

  // Shared mask map — persisted in memory for the session so UnmaskView can use it
  const [sessionMaskMap, setSessionMaskMap] = useState<MaskMap>(new Map());

  // Persist settings on change
  useEffect(() => { saveDetectors(detectors); }, [detectors]);
  useEffect(() => { saveCompression(compression); }, [compression]);
  useEffect(() => { saveCustomTerms(customTerms); }, [customTerms]);
  useEffect(() => { savePresets(presets); }, [presets]);

  const handleClearAll = () => {
    clearAll();
    setDetectors(loadDetectors());
    setCompression(loadCompression());
    setCustomTerms([]);
    setPresets([]);
    setSessionMaskMap(new Map());
  };

  return (
    <div className="h-screen flex flex-col bg-bg overflow-hidden text-text">
      <NavBar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1 flex flex-col min-h-0">
        {activeTab === 'mask' && (
          <MaskView
            detectors={detectors}
            compression={compression}
            customTerms={customTerms}
            onMaskMapUpdate={setSessionMaskMap}
          />
        )}
        {activeTab === 'unmask' && (
          <UnmaskView maskMap={sessionMaskMap} />
        )}
        {activeTab === 'rules' && (
          <RulesView
            detectors={detectors}
            onDetectorsChange={setDetectors}
            compression={compression}
            onCompressionChange={setCompression}
            customTerms={customTerms}
            onCustomTermsChange={setCustomTerms}
            presets={presets}
            onPresetsChange={setPresets}
            onClearAll={handleClearAll}
          />
        )}
      </main>
    </div>
  );
}
