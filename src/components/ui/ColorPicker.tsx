'use client';

import { useId, type KeyboardEvent, type PointerEvent } from 'react';
import { Check } from 'lucide-react';
import { hexToHsv, hsvToHex, type HsvColor } from '@/lib/color';
import { cn } from '@/lib/utils';

const SWATCHES = [
  ['Đỏ', '#d76262'], ['Cam', '#e79b46'], ['Vàng', '#edcc57'], ['Lục', '#8fbc63'],
  ['Bạc hà', '#51bd91'], ['Xanh ngọc', '#58b7b8'], ['Xanh trời', '#6ca6e8'], ['Lam', '#5688e9'],
  ['Chàm', '#7774d9'], ['Tím', '#9a82dc'], ['Hồng', '#db71aa'], ['Xám', '#8796aa'],
] as const;

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

export function ColorPicker({ label, value, onChange }: { label: string; value: HsvColor; onChange: (next: HsvColor) => void }) {
  const helpId = useId();
  const color = hsvToHex(value);
  const hueColor = hsvToHex({ hue: value.hue, saturation: 100, brightness: 100 });

  function pick(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    onChange({
      ...value,
      saturation: clampPercent((event.clientX - bounds.left) / bounds.width * 100),
      brightness: clampPercent((bounds.bottom - event.clientY) / bounds.height * 100),
    });
  }

  function adjustShade(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 10 : 1;
    const changes = {
      ArrowLeft: { saturation: clampPercent(value.saturation - step) },
      ArrowRight: { saturation: clampPercent(value.saturation + step) },
      ArrowUp: { brightness: clampPercent(value.brightness + step) },
      ArrowDown: { brightness: clampPercent(value.brightness - step) },
      Home: { saturation: 0 },
      End: { saturation: 100 },
    };
    const change = changes[event.key as keyof typeof changes];
    if (!change) return;
    event.preventDefault();
    onChange({ ...value, ...change });
  }

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <p id={helpId} className="sr-only">Dùng phím trái và phải để chỉnh độ đậm, phím lên và xuống để chỉnh độ sáng.</p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Bảng chọn màu"
        aria-describedby={helpId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value.saturation)}
        aria-valuetext={`Độ đậm ${Math.round(value.saturation)}%, độ sáng ${Math.round(value.brightness)}%`}
        className="relative h-32 w-full touch-none cursor-crosshair select-none overflow-hidden rounded-xl border border-black/15 sm:h-36"
        style={{ backgroundColor: hueColor, backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)' }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event); }}
        onKeyDown={adjustShade}
      >
        <span aria-hidden="true"
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#172030]"
          style={{ left: `clamp(10px, ${value.saturation}%, calc(100% - 10px))`, top: `clamp(10px, ${100 - value.brightness}%, calc(100% - 10px))`, backgroundColor: color }} />
      </div>
      <input
        type="range"
        aria-label="Sắc màu"
        min={0}
        max={360}
        step={1}
        value={Math.round(value.hue)}
        onChange={(event) => onChange({ ...value, hue: Number(event.target.value) })}
        className="block h-11 w-full cursor-pointer appearance-none rounded-xl bg-[linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)] bg-size-[100%_0.75rem] bg-center bg-no-repeat [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-(--picked-hue) [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_#172030] [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-(--picked-hue)"
        style={{ '--picked-hue': hueColor } as React.CSSProperties}
      />
      <div role="group" aria-label="Màu có sẵn" className="grid grid-cols-6 gap-1 sm:grid-cols-12">
        {SWATCHES.map(([label, swatch]) => (
          <button key={swatch} type="button" title={label} aria-label={label} aria-pressed={swatch === color}
            className={cn('grid min-h-11 min-w-0 place-items-center rounded-lg border hover:border-primary', swatch === color ? 'border-primary bg-accent' : 'border-transparent')}
            onClick={() => onChange(hexToHsv(swatch))}>
            <span className="grid size-6 place-items-center rounded-full border border-black/15" style={{ backgroundColor: swatch }}>
              {swatch === color && <Check aria-hidden="true" className="size-4 rounded-full bg-white p-0.5 text-black" />}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
