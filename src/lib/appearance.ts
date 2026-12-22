export type ColorMode = 'light' | 'dark';
export type Theme = ColorMode | 'system';

export interface ThemeColors {
  background: string;
  accent: string;
}

export interface AppearanceSettings {
  preset: string;
  light?: Partial<ThemeColors>;
  dark?: Partial<ThemeColors>;
}

export const THEME_STORAGE_KEY = 'homebase-theme';
export const COLORS_STORAGE_KEY = 'homebase-theme-colors';

export const THEME_PRESETS = [
  { id: 'homebase', name: 'HomeBase', light: { background: '#f4f6fa', accent: '#2852cf' }, dark: { background: '#10141c', accent: '#a3b9ff' } },
  { id: 'forest', name: 'Rừng sớm', light: { background: '#eaf4ec', accent: '#196040' }, dark: { background: '#10251a', accent: '#88dcac' } },
  { id: 'lavender', name: 'Tím sương', light: { background: '#f2edf9', accent: '#6c42a4' }, dark: { background: '#221b33', accent: '#c4a7fb' } },
  { id: 'sand', name: 'Cát ấm', light: { background: '#f7efe1', accent: '#874724' }, dark: { background: '#291c14', accent: '#efb68a' } },
] as const;

// Keep this function self-contained so the same palette is applied before the first paint.
export function resolveAppearance(raw: string, mode: ColorMode, presets: typeof THEME_PRESETS) {
  let saved: Partial<AppearanceSettings> | null = null;
  try { saved = JSON.parse(raw); } catch { /* Fall back to the default colors. */ }
  const preset = presets.find(({ id }) => id === saved?.preset) ?? presets[0];
  const validColor = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
  const light = { background: validColor(saved?.light?.background), accent: validColor(saved?.light?.accent) };
  const dark = { background: validColor(saved?.dark?.background), accent: validColor(saved?.dark?.accent) };
  const overrides = mode === 'dark' ? dark : light;
  const settings: AppearanceSettings = { preset: preset.id, light, dark };
  const backgroundInput = overrides.background ?? preset[mode].background;
  const accentInput = overrides.accent ?? preset[mode].accent;

  function channels(hex: string) {
    return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  }

  function luminance(hex: string) {
    const [r, g, b] = channels(hex).map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function applyTone(hex: string, target: number, fits: (color: string) => boolean) {
    if (fits(hex)) return hex;
    const original = channels(hex);
    const mix = (amount: number) => '#' + original.map((channel) =>
      Math.round(channel + (target - channel) * amount).toString(16).padStart(2, '0')).join('');
    let low = 0;
    let high = 1;
    for (let step = 0; step < 10; step += 1) {
      const middle = (low + high) / 2;
      if (fits(mix(middle))) high = middle;
      else low = middle;
    }
    return mix(high);
  }

  const isDark = mode === 'dark';
  const customizedBackground = preset.id !== 'homebase' || !!overrides.background;
  const customizedAccent = preset.id !== 'homebase' || !!overrides.accent;
  const background = customizedBackground
    ? applyTone(backgroundInput, isDark ? 0 : 255, (color) => isDark ? luminance(color) <= 0.026 : luminance(color) >= 0.84)
    : backgroundInput;
  // The accent doubles as button fill, link text and focus indicator.
  const accent = customizedAccent
    ? applyTone(accentInput, isDark ? 255 : 0, (color) => isDark ? luminance(color) >= 0.45 : luminance(color) <= 0.115)
    : accentInput;

  return { settings, backgroundInput, accentInput, background, accent, customizedBackground, customizedAccent };
}

export function applyAppearance(root: HTMLElement, mode: ColorMode, appearance: ReturnType<typeof resolveAppearance>) {
  root.classList.toggle('dark', mode === 'dark');
  root.toggleAttribute('data-theme-background', appearance.customizedBackground);
  root.toggleAttribute('data-theme-accent', appearance.customizedAccent);
  root.style.setProperty('--theme-background', appearance.background);
  root.style.setProperty('--theme-accent', appearance.accent);
  root.ownerDocument.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', appearance.background));
}

export const themeBootstrap = `
  (function(resolve, apply, presets, themeKey, colorsKey) {
    var savedMode = null;
    var savedColors = '';
    try {
      savedMode = localStorage.getItem(themeKey);
      savedColors = localStorage.getItem(colorsKey) || '';
    } catch {}
    var dark = savedMode === 'dark' || (savedMode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var mode = dark ? 'dark' : 'light';
    apply(document.documentElement, mode, resolve(savedColors, mode, presets));
  })(${resolveAppearance.toString()}, ${applyAppearance.toString()}, ${JSON.stringify(THEME_PRESETS)}, ${JSON.stringify(THEME_STORAGE_KEY)}, ${JSON.stringify(COLORS_STORAGE_KEY)});
`;
