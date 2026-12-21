'use client';

import { useState, type FormEvent } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ColorPicker } from '@/components/ui/ColorPicker';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useTheme } from '@/contexts/ThemeContext';
import { resolveAppearance, THEME_PRESETS, type AppearanceSettings, type ColorMode } from '@/lib/appearance';
import { hexToHsv, hexToRgb, hsvToHex, rgbToHex, type HsvColor } from '@/lib/color';
import { cn } from '@/lib/utils';

const COLOR_FIELDS = [
  { id: 'background', label: 'Màu nền' },
  { id: 'accent', label: 'Màu nhấn' },
] as const;

type ColorField = typeof COLOR_FIELDS[number];

function colorDraft(color: HsvColor) {
  const hex = hsvToHex(color);
  return { color, hex, rgb: hexToRgb(hex).map(String), valid: true };
}

export function ThemePaletteSettings() {
  const { appearance, resolvedTheme, setAppearance } = useTheme();
  const [editing, setEditing] = useState<ColorField | null>(null);
  const { settings, backgroundInput, accentInput, background, accent } = appearance;
  const editedColors = settings[resolvedTheme];
  const hasOverrides = !!(settings.light?.background || settings.light?.accent || settings.dark?.background || settings.dark?.accent);

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-2 text-sm font-semibold">Chủ đề màu</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {THEME_PRESETS.map(({ id, name }) => {
            const preview = resolveAppearance(JSON.stringify({ preset: id }), resolvedTheme, THEME_PRESETS);
            const selected = settings.preset === id && !hasOverrides;
            return (
              <button key={id} type="button" aria-pressed={selected} onClick={() => setAppearance({ preset: id })}
                className={cn('min-w-0 space-y-2 rounded-xl border p-2 text-left focus-visible:outline-2 focus-visible:outline-ring',
                  selected ? 'border-primary bg-accent' : 'border-border hover:bg-accent')}>
                <div aria-hidden="true" className="flex h-16 overflow-hidden rounded-lg border border-black/15"
                  style={{ backgroundColor: preview.background }}>
                  <span className="w-1/4 shrink-0 opacity-20" style={{ backgroundColor: preview.accent }} />
                  <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-2">
                    <span className="h-1.5 w-3/5 rounded-full opacity-55" style={{ backgroundColor: preview.accent }} />
                    <span className="h-1.5 w-5/6 rounded-full opacity-25" style={{ backgroundColor: preview.accent }} />
                    <span className="mt-0.5 h-2.5 w-2/5 rounded-sm" style={{ backgroundColor: preview.accent }} />
                  </span>
                </div>
                <span className="flex min-w-0 items-center justify-between gap-1 text-sm font-semibold">
                  {name}{selected && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id="theme-custom-colors" className="text-sm font-semibold">Màu riêng cho chế độ {resolvedTheme === 'dark' ? 'Tối' : 'Sáng'}</p>
          {(settings.preset !== 'homebase' || hasOverrides) && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setAppearance({ preset: 'homebase' })}>
              <RotateCcw className="size-4" aria-hidden="true" /> Trả về mặc định
            </Button>
          )}
        </div>
        <div role="group" aria-labelledby="theme-custom-colors" className="grid gap-2 sm:grid-cols-2">
          {COLOR_FIELDS.map((field) => {
            const applied = field.id === 'background' ? background : accent;
            return (
              <button key={field.id} type="button" onClick={() => setEditing(field)}
                className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-border px-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                <span aria-hidden="true" className="size-7 shrink-0 rounded-lg border border-border" style={{ backgroundColor: applied }} />
                <span className="min-w-0 flex-1 text-sm font-medium">{field.label}</span>
                <span className="font-mono text-xs uppercase text-text-secondary">{applied}</span>
              </button>
            );
          })}
        </div>
      </div>

      {editing && <ThemeColorEditor key={`${resolvedTheme}-${editing.id}`} field={editing} mode={resolvedTheme} settings={settings}
        value={editing.id === 'background' ? backgroundInput : accentInput} onClose={() => setEditing(null)}
        onSave={(color) => {
          setAppearance({ ...settings, [resolvedTheme]: { ...editedColors, [editing.id]: color } });
          setEditing(null);
        }} />}
    </div>
  );
}

function ThemeColorEditor({ field, mode, settings, value, onSave, onClose }: {
  field: ColorField;
  mode: ColorMode;
  settings: AppearanceSettings;
  value: string;
  onSave: (color: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => colorDraft(hexToHsv(value)));
  const color = hsvToHex(draft.color);
  const preview = resolveAppearance(JSON.stringify({
    ...settings, [mode]: { ...settings[mode], [field.id]: color },
  }), mode, THEME_PRESETS);
  const applied = preview[field.id];

  function enterHex(hex: string) {
    const normalized = hex.trim().replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(normalized)) {
      setDraft({ ...colorDraft(hexToHsv(`#${normalized}`)), hex });
    } else {
      setDraft({ ...draft, hex, valid: false });
    }
  }

  function enterRgb(index: number, value: string) {
    const rgb = draft.rgb.map((channel, current) => current === index ? value : channel);
    if (rgb.every((channel) => /^\d{1,3}$/.test(channel) && Number(channel) <= 255)) {
      const [red, green, blue] = rgb.map(Number);
      setDraft(colorDraft(hexToHsv(rgbToHex([red, green, blue]))));
    } else {
      setDraft({ ...draft, rgb, valid: false });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.valid) onSave(color);
  }

  return (
    <Modal isOpen title={field.label} maxWidth="sm" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ColorPicker label="Chọn màu" value={draft.color} onChange={(next) => setDraft(colorDraft(next))} />
        <div className="grid grid-cols-3 gap-2 min-[380px]:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <Input label="HEX" value={draft.hex} onChange={(event) => enterHex(event.target.value)} maxLength={7}
            className="px-2 font-mono" />
          {['Đỏ (R)', 'Lục (G)', 'Lam (B)'].map((label, index) => (
            <Input key={label} label={label} value={draft.rgb[index]} onChange={(event) => enterRgb(index, event.target.value)}
              inputMode="numeric" maxLength={3} className="px-2 font-mono" />
          ))}
        </div>
        {!draft.valid && <p role="status" className="text-xs text-destructive">Nhập mã HEX 6 ký tự hoặc giá trị RGB từ 0 đến 255.</p>}
        <div className="flex items-center gap-3 rounded-xl border border-border p-3" style={{
          backgroundColor: preview.background, color: mode === 'dark' ? '#eef1f7' : '#182236',
        }}>
          <span className="flex-1 text-sm font-medium">Xem trước</span>
          <span aria-hidden="true" className="h-6 w-14 rounded-md" style={{ backgroundColor: preview.accent }} />
          <span className="font-mono text-xs uppercase">{applied}</span>
        </div>
        {color !== applied && <p className="text-xs text-text-secondary">App điều chỉnh độ sáng của màu này để giữ độ tương phản.</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={!draft.valid}>Áp dụng</Button>
        </div>
      </form>
    </Modal>
  );
}
