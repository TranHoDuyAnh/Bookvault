'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { CATEGORY_MAP, INTERVAL_UNIT_LABELS, MAINTENANCE_TEMPLATES, type MaintenanceTemplate } from '@/lib/maintenance';
import { CategoryIcon } from './CategoryIcon';

export function MaintenanceTemplatesModal({
  existingTitles, busy, onClose, onAdd,
}: {
  existingTitles: Set<string>;
  busy: boolean;
  onClose: () => void;
  onAdd: (chosen: MaintenanceTemplate[]) => void;
}) {
  const [checked, setChecked] = useState<string[]>(() => MAINTENANCE_TEMPLATES.filter((template) => !existingTitles.has(template.title)).map((template) => template.key));
  const chosen = MAINTENANCE_TEMPLATES.filter((template) => checked.includes(template.key) && !existingTitles.has(template.title));

  return (
    <Modal isOpen onClose={onClose} title="Mẫu việc định kỳ" description="Chọn việc phù hợp rồi điều chỉnh lịch theo nhu cầu của bạn." maxWidth="lg">
      <div className="grid gap-2 sm:grid-cols-2">
        {MAINTENANCE_TEMPLATES.map((template) => {
          const exists = existingTitles.has(template.title);
          return (
            <label key={template.key} className="flex items-start gap-2 rounded-xl border border-border p-2.5">
              <CategoryIcon category={template.category} className="mt-0.5 size-4 shrink-0 text-text-secondary" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{template.title}</span>
                <span className="block text-xs text-text-muted">{CATEGORY_MAP[template.category].shortLabel} · Mỗi {template.interval_value} {INTERVAL_UNIT_LABELS[template.interval_unit]}{template.interval_km ? ` hoặc ${template.interval_km.toLocaleString('vi-VN')} km` : ''}</span>
                {exists && <span className="block text-xs font-medium text-success">Đã có trong danh sách</span>}
              </span>
              <input type="checkbox" disabled={exists || busy} checked={exists || checked.includes(template.key)}
                onChange={() => setChecked((current) => current.includes(template.key) ? current.filter((key) => key !== template.key) : [...current, template.key])}
                className="mt-0.5 size-4 shrink-0 accent-primary" />
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-text-muted">Chọn {chosen.length} việc mới</span>
        <Button disabled={!chosen.length || busy} onClick={() => onAdd(chosen)}>{busy ? 'Đang thêm…' : `Thêm ${chosen.length} việc`}</Button>
      </div>
    </Modal>
  );
}
