'use client';

import { useEffect, useRef, type PointerEvent } from 'react';
import { moneyChartAxisLabel, moneyChartScale } from '@/lib/moneyCharts';

type Plot =
  | { kind: 'cashflow'; values: number[]; firstShortage: number }
  | { kind: 'ledger'; values: { income: number; expense: number }[] };

type PlotBounds = { left: number; right: number; centered: boolean };

function drawChart(canvas: HTMLCanvasElement, plot: Plot, labels: string[], selected: number): PlotBounds | null {
  const { width, height } = canvas.getBoundingClientRect();
  const context = canvas.getContext('2d');
  const length = plot.values.length;
  if (!context || width < 100 || height < 90 || !length) return null;

  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const style = getComputedStyle(canvas);
  const color = (token: string) => style.getPropertyValue(`--${token}`).trim() || style.color;
  context.font = `11px ${style.fontFamily}`;
  const scale = moneyChartScale(plot.kind === 'cashflow' ? plot.values : plot.values.flatMap(({ income, expense }) => [income, -expense]));
  const left = Math.max(...scale.ticks.map((value) => context.measureText(moneyChartAxisLabel(value)).width)) + 9;
  const right = width - 10;
  const top = 10;
  const bottom = height - 24;
  const centered = plot.kind === 'ledger';
  const stride = (right - left) / (centered ? length : Math.max(1, length - 1));
  const x = (index: number) => length === 1 ? (left + right) / 2 : left + (index + (centered ? .5 : 0)) * stride;
  const y = (amount: number) => bottom - ((amount - scale.lower) / (scale.upper - scale.lower)) * (bottom - top);
  const zero = y(0);

  if (plot.kind === 'cashflow' && zero < bottom) {
    context.fillStyle = color('destructive-subtle');
    context.fillRect(left, zero, right - left, bottom - zero);
  }
  if (centered && selected >= 0 && selected < length) {
    context.fillStyle = color('muted');
    context.fillRect(x(selected) - stride / 2, top, stride, bottom - top);
  }

  context.textAlign = 'right';
  context.textBaseline = 'middle';
  for (const tick of scale.ticks) {
    const yy = y(tick);
    context.strokeStyle = color(tick === 0 ? 'text-muted' : 'border');
    context.lineWidth = tick === 0 ? 1.25 : 1;
    context.setLineDash(tick === 0 && plot.kind === 'cashflow' ? [4, 4] : []);
    context.beginPath();
    context.moveTo(left, yy);
    context.lineTo(right, yy);
    context.stroke();
    context.fillStyle = color(tick === 0 ? 'foreground' : 'text-muted');
    context.fillText(moneyChartAxisLabel(tick), left - 5, yy);
  }
  context.setLineDash([]);

  if (plot.kind === 'ledger') {
    const barWidth = Math.min(42, stride * .64);
    plot.values.forEach(({ income, expense }, index) => {
      const start = x(index) - barWidth / 2;
      context.fillStyle = color('success');
      context.fillRect(start, y(income), barWidth, zero - y(income));
      context.fillStyle = color('warning');
      context.fillRect(start, zero, barWidth, y(-expense) - zero);
    });
  } else {
    let balanceColor: string | CanvasGradient = color(scale.upper <= 0 ? 'destructive' : 'primary');
    if (scale.lower < 0 && scale.upper > 0 && plot.values.some((value) => value < 0)) {
      const threshold = (zero - top) / (bottom - top);
      const gradient = context.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, color('primary'));
      gradient.addColorStop(threshold, color('primary'));
      gradient.addColorStop(threshold, color('destructive'));
      gradient.addColorStop(1, color('destructive'));
      balanceColor = gradient;
    }
    context.lineWidth = 2;
    context.lineJoin = 'round';
    context.strokeStyle = balanceColor;
    context.beginPath();
    plot.values.forEach((value, index) => {
      if (index === 0) context.moveTo(x(index), y(value));
      else context.lineTo(x(index), y(value));
    });
    context.stroke();
    if (selected >= 0 && selected < length) {
      context.setLineDash([3, 4]);
      context.lineWidth = 1;
      context.strokeStyle = color('text-muted');
      context.beginPath();
      context.moveTo(x(selected), top);
      context.lineTo(x(selected), bottom);
      context.stroke();
      context.setLineDash([]);
    }
    for (const index of new Set([plot.firstShortage, selected])) {
      if (index < 0 || index >= length) continue;
      context.beginPath();
      context.arc(x(index), y(plot.values[index]), 4, 0, Math.PI * 2);
      context.fillStyle = color(plot.values[index] < 0 ? 'destructive' : 'primary');
      context.fill();
    }
  }

  const widest = Math.max(...labels.map((label) => context.measureText(label).width));
  const tickCount = Math.min(length, Math.max(2, Math.floor((right - left) / (widest + 13))));
  context.fillStyle = color('text-muted');
  for (let tick = 0; tick < tickCount; tick++) {
    const index = tickCount === 1 ? 0 : Math.round(tick * (length - 1) / (tickCount - 1));
    context.textAlign = index === 0 ? 'left' : index === length - 1 ? 'right' : 'center';
    context.fillText(labels[index], x(index), bottom + 13);
  }
  return { left, right, centered };
}

export function MoneyChartCanvas({ plot, labels, selected, label, onSelect }: {
  plot: Plot; labels: string[]; selected: number; label: string; onSelect: (index: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bounds = useRef<PlotBounds | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const redraw = () => { bounds.current = drawChart(element, plot, labels, selected); };
    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(element);
    const theme = new MutationObserver(redraw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', redraw);
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) redraw();
    });
    return () => {
      active = false;
      observer.disconnect();
      theme.disconnect();
      window.removeEventListener('resize', redraw);
    };
  }, [plot, labels, selected]);

  function selectPoint(event: PointerEvent<HTMLCanvasElement>) {
    const area = bounds.current;
    if (!area || !plot.values.length) return;
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
    if (offset < area.left || offset > area.right) return;
    const position = (offset - area.left) / (area.right - area.left);
    const index = area.centered ? Math.floor(position * plot.values.length) : Math.round(position * (plot.values.length - 1));
    onSelect(Math.min(plot.values.length - 1, index));
  }

  return <canvas ref={canvas} role="img" aria-label={label} className="block h-48 w-full sm:h-56" onPointerUp={selectPoint} />;
}
