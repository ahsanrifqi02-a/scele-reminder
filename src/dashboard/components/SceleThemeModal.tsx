import { RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_SCELE_THEME } from '../../lib/storage';
import type { SceleThemeConfig } from '../../types/assignment';

interface SceleThemeModalProps {
  sceleTheme: SceleThemeConfig;
  onChange: (next: SceleThemeConfig) => Promise<void>;
  onClose: () => void;
}

const PRESETS: { name: string; theme: Omit<SceleThemeConfig, 'enabled'> }[] = [
  {
    name: 'Google Dark',
    theme: {
      backgroundColor: '#131314',
      surfaceColor: '#1E1F20',
      textColor: '#E3E3E3',
      accentColor: '#A8C7FA',
    },
  },
  {
    name: 'Midnight',
    theme: {
      backgroundColor: '#0F172A',
      surfaceColor: '#1E293B',
      textColor: '#E2E8F0',
      accentColor: '#60A5FA',
    },
  },
  {
    name: 'Warm Dark',
    theme: {
      backgroundColor: '#262624',
      surfaceColor: '#30302E',
      textColor: '#ECEBE6',
      accentColor: '#D97757',
    },
  },
  {
    name: 'AMOLED',
    theme: {
      backgroundColor: '#000000',
      surfaceColor: '#121212',
      textColor: '#F5F5F5',
      accentColor: '#8AB4F8',
    },
  },
  {
    name: 'Soft Paper',
    theme: {
      backgroundColor: '#F8FAFD',
      surfaceColor: '#FFFFFF',
      textColor: '#1F1F1F',
      accentColor: '#0B57D0',
    },
  },
];

interface ColorPickerRowProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function normalizeHexInput(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

function ColorPickerRow({ label, value, onChange }: ColorPickerRowProps) {
  const [draft, setDraft] = useState(value.toUpperCase());

  useEffect(() => {
    setDraft(value.toUpperCase());
  }, [value]);

  const handleTextChange = (next: string) => {
    setDraft(next);
    const cleaned = next.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      onChange(`#${cleaned.toUpperCase()}`);
    }
  };

  const handleBlur = () => {
    const normalized = normalizeHexInput(draft);
    if (normalized) {
      setDraft(normalized);
      onChange(normalized);
    } else {
      setDraft(value.toUpperCase());
    }
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleBlur();
          }}
          maxLength={7}
          spellCheck={false}
          aria-label={`${label} hex code`}
          className="w-[82px] px-2.5 py-1 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-xs font-mono text-center uppercase text-[#1F1F1F] dark:text-[#E3E3E3] border border-transparent focus:border-[#0B57D0] dark:focus:border-[#A8C7FA]"
        />
        <label className="relative w-8 h-8 rounded-full overflow-hidden border border-[#DADCE0] dark:border-[#3C4043] cursor-pointer shadow-2xs shrink-0">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute -inset-2 w-12 h-12 cursor-pointer border-0 p-0 bg-transparent"
            aria-label={label}
          />
        </label>
      </div>
    </div>
  );
}

export function SceleThemeModal({
  sceleTheme,
  onChange,
  onClose,
}: SceleThemeModalProps) {
  const patch = (partial: Partial<SceleThemeConfig>) => {
    void onChange({ ...sceleTheme, ...partial });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#3C4043] rounded-[28px] shadow-xl overflow-hidden">
        <div className="px-6 pt-5 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-google-display text-[18px] font-medium">
              SCELE Page Theme
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              Applies live to scele.cs.ui.ac.id
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          {/* Enable toggle */}
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Enable custom theme on SCELE</p>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Updates open SCELE tabs instantly
              </p>
            </div>
            <input
              type="checkbox"
              checked={sceleTheme.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
              className="w-4 h-4 accent-[#0B57D0] dark:accent-[#A8C7FA]"
            />
          </label>

          {/* Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
              Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => patch({ enabled: true, ...preset.theme })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] transition-colors cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.theme.backgroundColor }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Color wheels */}
          <div className="space-y-3 pt-3 border-t border-[#E0E3E7] dark:border-[#2E3033]">
            <ColorPickerRow
              label="Background color"
              value={sceleTheme.backgroundColor}
              onChange={(backgroundColor) => patch({ enabled: true, backgroundColor })}
            />
            <ColorPickerRow
              label="Card / Surface color"
              value={sceleTheme.surfaceColor}
              onChange={(surfaceColor) => patch({ enabled: true, surfaceColor })}
            />
            <ColorPickerRow
              label="Font color"
              value={sceleTheme.textColor}
              onChange={(textColor) => patch({ enabled: true, textColor })}
            />
            <ColorPickerRow
              label="Link / Accent color"
              value={sceleTheme.accentColor}
              onChange={(accentColor) => patch({ enabled: true, accentColor })}
            />
          </div>

          {/* Live mini-preview */}
          <div
            className="rounded-2xl p-3.5 border border-black/10 dark:border-white/10 space-y-2 transition-colors"
            style={{
              backgroundColor: sceleTheme.backgroundColor,
              color: sceleTheme.textColor,
            }}
          >
            <div
              className="rounded-xl p-3 space-y-1 border border-black/10 dark:border-white/10"
              style={{ backgroundColor: sceleTheme.surfaceColor }}
            >
              <p className="text-xs font-semibold">
                Struktur Data &amp; Algoritma (SDA)
              </p>
              <p className="text-[11px] opacity-75">
                Preview of how text and cards look on scele.cs.ui.ac.id
              </p>
              <span
                className="inline-block text-[11px] font-medium underline pt-0.5"
                style={{ color: sceleTheme.accentColor }}
              >
                Checkpoint 12: Hash Table
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 flex items-center justify-between">
          <button
            onClick={() =>
              void onChange({ ...DEFAULT_SCELE_THEME, enabled: sceleTheme.enabled })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset defaults
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] hover:opacity-90 text-xs font-medium transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
