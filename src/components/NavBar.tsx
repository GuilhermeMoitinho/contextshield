import { Shield, Wifi, Zap } from 'lucide-react';

type Tab = 'mask' | 'unmask' | 'rules';

interface NavBarProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
}

export function NavBar({ activeTab, onTabChange }: NavBarProps) {
  const tabs: { id: Tab; label: string }[] = [
    { id: 'mask', label: 'Preparar & Proteger' },
    { id: 'unmask', label: 'Restaurar Resposta' },
    { id: 'rules', label: 'Regras & Presets' },
  ];

  return (
    <header className="flex-shrink-0 h-14 border-b border-border bg-surface flex items-center px-4 gap-6">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-2">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
          <Shield size={14} className="text-emerald-400" />
        </div>
        <span className="font-bold text-sm text-text tracking-tight">ContextShield</span>
      </div>

      {/* Tabs */}
      <nav className="flex items-center gap-1 flex-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'text-text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Badge */}
      <div className="flex items-center gap-1.5 text-xs text-text-dim border border-border/50 rounded-full px-2.5 py-1 bg-surface-2">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span>100% Offline</span>
        <span className="text-border">•</span>
        <Wifi size={10} className="text-text-dim" />
        <span>Zero Telemetry</span>
      </div>
    </header>
  );
}
