import { endOfMonth, format, isValid, parseISO } from 'date-fns';
import type { MoneyEntry, MoneyKind } from '../types/money.ts';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const MONEY_KINDS = { EXPENSE: 'Chi', INCOME: 'Thu' } as const;
export const MAX_MONEY_AMOUNT = 999_999_999_999;

export function formatMoney(value: number | bigint) {
  return currency.format(value);
}

export function parseMoneyAmount(input: string): number | null {
  const value = input.trim();
  if (!/^\d+$/.test(value) && !/^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(value)) return null;
  const amount = Number(value.replace(/[., ]/g, ''));
  return amount > 0 && amount <= MAX_MONEY_AMOUNT ? amount : null;
}

export function moneyMonth(month: string) {
  const first = `${month}-01`;
  const start = parseISO(first);
  return { first, last: format(endOfMonth(start), 'yyyy-MM-dd') };
}

export function isMoneyDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '1900-01-01' && date <= '9999-12-31' && isValid(parseISO(date));
}

function hexToRgb(hex: string) {
  return (hex.match(/[0-9a-f]{2}/gi) ?? ['00', '00', '00']).map((part) => parseInt(part, 16));
}

export interface HsvColor {
  hue: number;
  saturation: number;
  brightness: number;
}

export function hexToHsv(hex: string): HsvColor {
  const [red, green, blue] = hexToRgb(hex).map((channel) => channel / 255);
  const maximum = Math.max(red, green, blue);
  const difference = maximum - Math.min(red, green, blue);
  let hue = 0;
  if (difference !== 0) {
    if (maximum === red) hue = (green - blue) / difference;
    else if (maximum === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
  }
  return { hue: (hue * 60 + 360) % 360, saturation: maximum ? difference / maximum * 100 : 0, brightness: maximum * 100 };
}

export function hsvToHex({ hue, saturation, brightness }: HsvColor) {
  const value = brightness / 100;
  const chroma = value * saturation / 100;
  const channel = (index: number) => {
    const sector = (index + hue / 60) % 6;
    const component = value - chroma * Math.max(0, Math.min(sector, 4 - sector, 1));
    return Math.round(255 * component).toString(16).padStart(2, '0');
  };
  return '#' + channel(5) + channel(3) + channel(1);
}

export function moneyIconInk(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000000' : '#ffffff';
}

export function summarizeMoney(entries: MoneyEntry[]) {
  const totals: Record<MoneyKind, bigint> = { INCOME: BigInt(0), EXPENSE: BigInt(0) };
  const byCategory: Record<MoneyKind, Map<string, bigint>> = { INCOME: new Map(), EXPENSE: new Map() };
  for (const { amount, kind, category_id } of entries) {
    const exact = BigInt(amount);
    totals[kind] += exact;
    byCategory[kind].set(category_id, (byCategory[kind].get(category_id) ?? BigInt(0)) + exact);
  }
  return { totals, byCategory, net: totals.INCOME - totals.EXPENSE };
}
