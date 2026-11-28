interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  size?: 'sm' | 'md';
}

export function Toggle({ checked, onChange, label, description, size = 'md' }: ToggleProps) {
  const knobSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const trackW = size === 'sm' ? 'w-7' : 'w-9';
  const trackH = size === 'sm' ? 'h-4' : 'h-5';
  const translateX = size === 'sm' ? 'translate-x-3.5' : 'translate-x-4';

  return (
    <label className="flex items-start gap-2.5 cursor-pointer group select-none">
      <div className="relative mt-0.5 flex-shrink-0">
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div
          className={`${trackW} ${trackH} rounded-full transition-colors duration-200 ${
            checked ? 'bg-emerald-500' : 'bg-surface-3 border border-border'
          }`}
        />
        <div
          className={`absolute top-0.5 left-0.5 ${knobSize} rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? translateX : 'translate-x-0'
          }`}
        />
      </div>
      <div className="flex-1 min-w-0">
        <span className={`block font-medium text-text group-hover:text-text-bright transition-colors ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
          {label}
        </span>
        {description && (
          <span className="block text-xs text-text-muted mt-0.5">{description}</span>
        )}
      </div>
    </label>
  );
}
