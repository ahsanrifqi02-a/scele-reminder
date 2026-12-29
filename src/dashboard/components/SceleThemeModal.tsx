import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Input, Modal, Toggle } from '../../components/ui';
import { DEFAULT_SCELE_THEME } from '../../lib/storage';
import type { SceleThemeConfig } from '../../types/assignment';

interface SceleThemeModalProps {
  sceleTheme: SceleThemeConfig;
  onChange: (next: SceleThemeConfig) => Promise<void>;
  onClose: () => void;
}

const PRESETS: { name: string; theme: Omit<SceleThemeConfig, 'enabled'> }[] = [
  {
    name: 'Slate Dark',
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
      <span className="text-[14px] font-medium leading-[1.3] text-[var(--text-primary)]">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <div className="w-[96px]">
          <Input
            inputSize="sm"
            value={draft}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleBlur();
            }}
            maxLength={7}
            spellCheck={false}
            aria-label={`${label} hex code`}
            className="text-center uppercase font-mono"
          />
        </div>
        <label className="relative w-8 h-8 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-strong)] cursor-pointer shrink-0">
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
    <Modal
      title="SCELE Page Theme"
      description="Customize colors applied live to scele.cs.ui.ac.id tabs."
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              void onChange({ ...DEFAULT_SCELE_THEME, enabled: sceleTheme.enabled })
            }
          >
            <RotateCcw className="w-4 h-4" />
            Reset defaults
          </Button>
          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <Toggle
          checked={sceleTheme.enabled}
          onChange={(checked) => patch({ enabled: checked })}
          label="Enable custom theme on SCELE"
          description="Updates open scele.cs.ui.ac.id tabs immediately."
        />

        {/* Presets */}
        <section className="space-y-2 pt-4 border-t border-[var(--border-default)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
            Presets
          </h3>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.name}
                variant="secondary"
                size="sm"
                onClick={() => patch({ enabled: true, ...preset.theme })}
              >
                <span
                  className="w-3 h-3 rounded-[var(--radius-pill)] border border-[var(--border-strong)] shrink-0"
                  style={{ backgroundColor: preset.theme.backgroundColor }}
                />
                {preset.name}
              </Button>
            ))}
          </div>
        </section>

        {/* Custom Colors */}
        <section className="space-y-3 pt-4 border-t border-[var(--border-default)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
            Custom colors
          </h3>
          <ColorPickerRow
            label="Background color"
            value={sceleTheme.backgroundColor}
            onChange={(backgroundColor) => patch({ enabled: true, backgroundColor })}
          />
          <ColorPickerRow
            label="Surface color"
            value={sceleTheme.surfaceColor}
            onChange={(surfaceColor) => patch({ enabled: true, surfaceColor })}
          />
          <ColorPickerRow
            label="Text color"
            value={sceleTheme.textColor}
            onChange={(textColor) => patch({ enabled: true, textColor })}
          />
          <ColorPickerRow
            label="Link accent color"
            value={sceleTheme.accentColor}
            onChange={(accentColor) => patch({ enabled: true, accentColor })}
          />
        </section>

        {/* Flat Live Preview */}
        <section className="space-y-2 pt-4 border-t border-[var(--border-default)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
            Live preview
          </h3>
          <div
            className="rounded-[var(--radius-lg)] p-4 border border-[var(--border-default)] space-y-2 transition-colors duration-150"
            style={{
              backgroundColor: sceleTheme.backgroundColor,
              color: sceleTheme.textColor,
            }}
          >
            <div
              className="rounded-[var(--radius-md)] p-3 space-y-1"
              style={{ backgroundColor: sceleTheme.surfaceColor }}
            >
              <p className="text-[14px] font-semibold leading-[1.3]">
                Struktur Data &amp; Algoritma (SDA)
              </p>
              <p className="text-[12px] leading-[1.5] opacity-80">
                Sample course text and surface appearance on scele.cs.ui.ac.id.
              </p>
              <span
                className="inline-block text-[12px] font-medium underline"
                style={{ color: sceleTheme.accentColor }}
              >
                Checkpoint 12: Hash Table
              </span>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
