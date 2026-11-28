import { Copy, Check } from 'lucide-react';
import { useState, useCallback } from 'react';

interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function CopyButton({ text, label, className = '', size = 'md' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [text]);

  const iconSize = size === 'sm' ? 12 : 14;
  const padding = size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm';

  return (
    <button
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded font-medium transition-all duration-150
        ${copied
          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
          : 'bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-text border border-border'
        }
        ${padding} ${className}`}
    >
      {copied ? (
        <Check size={iconSize} />
      ) : (
        <Copy size={iconSize} />
      )}
      {label && <span>{copied ? 'Copiado!' : label}</span>}
    </button>
  );
}
