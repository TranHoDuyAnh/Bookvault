'use client';

import { useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';

export function MoneyPeriod({ month, current, onChange, groupLabel = 'Tháng xem sổ', currentLabel = 'Tháng này' }: {
  month: string; current: string; onChange: (month: string) => void; groupLabel?: string; currentLabel?: string;
}) {
  const [picker, setPicker] = useState(false);
  const [year, monthNumber] = month.split('-');
  const move = (by: number) => onChange(format(addMonths(parseISO(`${month}-01`), by), 'yyyy-MM'));
  return (
    <>
      <div aria-label={groupLabel} role="group" className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1">
          <Button type="button" size="icon" variant="ghost" className="rounded-full" aria-label="Tháng trước" disabled={month <= '1900-01'} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" className="size-5" /></Button>
          <Button type="button" variant="ghost" aria-haspopup="dialog" onClick={() => setPicker(true)} className="gap-2 rounded-full font-semibold tabular-nums">
            <CalendarDays aria-hidden="true" className="size-4 text-text-muted" /> Tháng {Number(monthNumber)}/{year}
          </Button>
          <Button type="button" size="icon" variant="ghost" className="rounded-full" aria-label="Tháng sau" disabled={month >= '9999-12'} onClick={() => move(1)}><ChevronRight aria-hidden="true" className="size-5" /></Button>
        </div>
        {month !== current && <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => onChange(current)}>{currentLabel}</Button>}
      </div>
      {picker && <MonthPicker month={month} onClose={() => setPicker(false)} onSelect={(value) => { onChange(value); setPicker(false); }} />}
    </>
  );
}

function MonthPicker({ month, onClose, onSelect }: { month: string; onClose: () => void; onSelect: (value: string) => void }) {
  const [year, setYear] = useState(month.slice(0, 4));
  const [number, setNumber] = useState(month.slice(5));
  const valid = /^\d{4}$/.test(year) && Number(year) >= 1900;
  return (
    <Modal isOpen title="Chọn tháng" maxWidth="sm" onClose={onClose}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (valid) onSelect(`${year}-${number}`); }}>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Tháng" value={number} onChange={(event) => setNumber(event.target.value)}>
            {Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, '0')}>{index + 1}</option>)}
          </Select>
          <Input label="Năm" type="number" inputMode="numeric" min={1900} max={9999} required value={year} onChange={(event) => setYear(event.target.value)} />
        </div>
        <Button type="submit" disabled={!valid}>Xem tháng</Button>
      </form>
    </Modal>
  );
}
