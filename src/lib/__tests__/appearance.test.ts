import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { resolveAppearance, THEME_PRESETS, themeBootstrap } from '../appearance.ts';
import { hexToRgb } from '../color.ts';

function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const srgb = value / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

test('theme presets keep readable text and accent colors in both modes', () => {
  for (const preset of THEME_PRESETS) {
    for (const mode of ['light', 'dark'] as const) {
      const { background, accent } = resolveAppearance(JSON.stringify({ preset: preset.id }), mode, THEME_PRESETS);
      const text = mode === 'dark' ? '#eef1f7' : '#182236';
      const buttonText = mode === 'dark' ? '#10141c' : '#ffffff';
      assert.ok(contrast(background, text) >= 4.5);
      assert.ok(contrast(background, accent) >= 4.5);
      assert.ok(contrast(accent, buttonText) >= 4.5);
    }
  }
});

test('custom colors are kept by mode and adjusted when needed for contrast', () => {
  const saved = JSON.stringify({
    preset: 'forest', light: { background: '#000000', accent: '#ffffff' },
    dark: { background: '#062017', accent: '#99ffcc' },
  });
  const light = resolveAppearance(saved, 'light', THEME_PRESETS);
  assert.equal(light.backgroundInput, '#000000');
  assert.equal(light.accentInput, '#ffffff');
  assert.ok(contrast(light.background, light.accent) >= 4.5);
  const dark = resolveAppearance(saved, 'dark', THEME_PRESETS);
  assert.equal(dark.background, '#062017');
  assert.equal(dark.accent, '#99ffcc');
  assert.equal(resolveAppearance('malformed', 'light', THEME_PRESETS).background, '#f4f6fa');
  assert.equal(resolveAppearance('{"preset":"unknown","light":{"background":"red"}}', 'light', THEME_PRESETS).background, '#f4f6fa');
});

test('the first-paint script applies the stored palette and follows system mode', () => {
  const saved = JSON.stringify({ preset: 'lavender', dark: { background: '#101115' } });
  const changes = new Map<string, string | boolean>();
  const documentElement = {
    classList: { toggle: (key: string, value: boolean) => changes.set(key, value) },
    toggleAttribute: (key: string, value: boolean) => changes.set(key, value),
    style: { setProperty: (key: string, value: string) => changes.set(key, value) },
    ownerDocument: { querySelectorAll: () => [{ setAttribute: (key: string, value: string) => changes.set(key, value) }] },
  };
  runInNewContext(themeBootstrap, {
    document: { documentElement },
    window: { matchMedia: () => ({ matches: true }) },
    localStorage: { getItem: (key: string) => key === 'homebase-theme' ? 'system' : saved },
  });
  const colors = resolveAppearance(saved, 'dark', THEME_PRESETS);
  assert.equal(changes.get('dark'), true);
  assert.equal(changes.get('data-theme-background'), true);
  assert.equal(changes.get('--theme-background'), colors.background);
  assert.equal(changes.get('--theme-accent'), colors.accent);
  assert.equal(changes.get('content'), colors.background);
});
