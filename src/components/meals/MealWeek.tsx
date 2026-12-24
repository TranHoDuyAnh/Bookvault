import { format, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { MealRecipe, PlannedMeal } from '@/lib/mealPlanner';
import { cn } from '@/lib/utils';

export function MealWeek({ days, today, meals, recipes, busy, onAdd, onEdit, onRemove }: {
  days: string[];
  today: string;
  meals: PlannedMeal[];
  recipes: ReadonlyMap<string, MealRecipe>;
  busy: boolean;
  onAdd: (date: string) => void;
  onEdit: (recipe: MealRecipe) => void;
  onRemove: (meal: PlannedMeal) => void;
}) {
  const primaryDay = days.includes(today) ? today : days[0];
  const byDate = new Map<string, PlannedMeal[]>();
  for (const meal of meals) {
    const entries = byDate.get(meal.meal_date) ?? [];
    entries.push(meal);
    byDate.set(meal.meal_date, entries);
  }

  return (
    <ul aria-label="Thực đơn trong tuần" className="divide-y divide-border">
      {days.map((date) => {
        const current = date === today;
        const entries = byDate.get(date) ?? [];
        const parsed = parseISO(date);
        const weekday = current ? 'Hôm nay' : format(parsed, 'EEEE', { locale: vi });
        const accessibleDate = format(parsed, 'EEEE dd/MM', { locale: vi });
        return (
          <li key={date} aria-current={current ? 'date' : undefined} className={cn(
            'grid grid-cols-[4.15rem_minmax(0,1fr)_auto] items-start gap-2 px-3 py-1 sm:grid-cols-[6.25rem_minmax(0,1fr)_auto] sm:gap-3 sm:px-4',
            current && 'bg-accent/35',
          )}>
            <div className={cn('flex min-h-11 flex-col justify-center px-0.5', current && 'text-primary')}>
              <span className="text-xs font-semibold first-letter:uppercase">{weekday}</span>
              <time dateTime={date} className="text-xs tabular-nums text-text-muted">{format(parsed, 'dd/MM')}</time>
            </div>
            <ul className="min-w-0 divide-y divide-border" aria-label={`Món ngày ${accessibleDate}`}>
              {entries.map((meal) => {
                const recipe = recipes.get(meal.recipe_id);
                if (!recipe) return null;
                return (
                  <li key={meal.id} className="flex min-w-0 items-center">
                    <button type="button" disabled={busy} onClick={() => onEdit(recipe)} aria-label={`Sửa món ${recipe.title}`}
                      className="group flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-1 text-left text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60">
                      <span className="wrap-break-word">{recipe.title}</span><Pencil aria-hidden="true" className="size-3 shrink-0 text-text-muted" />
                    </button>
                    <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" aria-label={`Bỏ ${recipe.title} ngày ${accessibleDate}`}
                      disabled={busy} onClick={() => onRemove(meal)}>
                      <X aria-hidden="true" className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
            {date === primaryDay && entries.length === 0 ? (
              <Button type="button" size="sm" className="min-h-11 px-2.5" disabled={busy} aria-label={`Thêm món ngày ${accessibleDate}`} onClick={() => onAdd(date)}>
                <Plus aria-hidden="true" className="size-4" /> Thêm món
              </Button>
            ) : (
              <Button type="button" size="icon" variant="ghost" className="min-h-11 min-w-11 text-primary" disabled={busy}
                aria-label={`Thêm món ngày ${accessibleDate}`} onClick={() => onAdd(date)}>
                <Plus aria-hidden="true" className="size-4" />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
