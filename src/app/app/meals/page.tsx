'use client';

import { useState, useSyncExternalStore } from 'react';
import { format, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, ShoppingBasket } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/common/ErrorState';
import { GroceryChecklist } from '@/components/meals/GroceryChecklist';
import { MealWeek } from '@/components/meals/MealWeek';
import { RecipeEditor } from '@/components/meals/RecipeEditor';
import { RecipePicker } from '@/components/meals/RecipePicker';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMealPlanner } from '@/hooks/useMealPlanner';
import { useUser } from '@/hooks/useUser';
import { buildGroceryList, type GroceryItem, type MealRecipe, type PlannedMeal } from '@/lib/mealPlanner';
import { rhythmToday, rhythmWeekDates, shiftRhythmDate } from '@/lib/rhythm';
import { addPlannedMeal, removePlannedMeal, saveMealRecipe } from '@/services/mealPlanner';

type View = 'plan' | 'shop';
type MealTarget = { id: string; date: string };
type Overlay =
  | { kind: 'pick'; target: MealTarget; activeRecipe?: string }
  | { kind: 'edit'; recipe?: MealRecipe; target?: MealTarget; backToPicker?: MealTarget; savedRecipeId?: string };

const mobileMedia = '(pointer: coarse) and (hover: none), (width < 40rem)';
const views = [
  { id: 'plan', label: 'Thực đơn', icon: CalendarDays },
  { id: 'shop', label: 'Đi chợ', icon: ShoppingBasket },
] as const;

function subscribeScreen(update: () => void) {
  const media = window.matchMedia(mobileMedia);
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

function mealDateLabel(date: string) {
  return format(parseISO(date), 'EEEE, dd/MM', { locale: vi });
}

export default function MealsPage() {
  const { user, loading } = useUser();
  const mobile = useSyncExternalStore(subscribeScreen, () => window.matchMedia(mobileMedia).matches, () => false);
  const [view, setView] = useState<View | null>(null);
  const [weekAnchor, setWeekAnchor] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const today = rhythmToday();
  const anchor = weekAnchor ?? today;
  const days = rhythmWeekDates(anchor);
  const monday = days[0];
  const sunday = days[6];
  const thisWeek = days.includes(today);
  const mode = view ?? (mobile ? 'shop' : 'plan');
  const { plan, change, toggle, pendingChecks } = useMealPlanner(user?.id, monday, sunday);
  const recipes = plan.data?.recipes ?? [];
  const meals = plan.data?.meals ?? [];
  const catalog = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const shopping = buildGroceryList(recipes, meals, plan.data?.checks ?? []);
  const ready = !!user && plan.isSuccess;

  function beginAdding(date: string) {
    if (!ready || change.isPending) return;
    const target = { id: crypto.randomUUID(), date };
    setOverlay(recipes.length ? { kind: 'pick', target } : { kind: 'edit', target });
  }

  function addSavedMeal(recipe: MealRecipe) {
    if (!user || overlay?.kind !== 'pick' || change.isPending) return;
    const target = overlay.activeRecipe && overlay.activeRecipe !== recipe.id ? { ...overlay.target, id: crypto.randomUUID() } : overlay.target;
    setOverlay({ kind: 'pick', target, activeRecipe: recipe.id });
    change.mutate(() => addPlannedMeal(user.id, { id: target.id, meal_date: target.date, recipe_id: recipe.id }), {
      onSuccess: () => {
        setOverlay(null);
        toast.success(`Đã thêm ${recipe.title}.`);
      },
    });
  }

  async function saveRecipe(draft: Omit<MealRecipe, 'id'>) {
    if (!user || overlay?.kind !== 'edit' || change.isPending) return;
    await change.mutateAsync(async () => {
      const saved = await saveMealRecipe(user.id, draft, overlay.savedRecipeId ?? overlay.recipe?.id);
      if (overlay.target) {
        const { date, id } = overlay.target;
        setOverlay({ ...overlay, savedRecipeId: saved.id });
        try {
          await addPlannedMeal(user.id, { id, meal_date: date, recipe_id: saved.id });
        } catch {
          throw new Error('Đã lưu món. Chưa thêm được vào thực đơn, hãy bấm thử lại.');
        }
      }
      return saved;
    });
    setOverlay(overlay.backToPicker ? { kind: 'pick', target: overlay.backToPicker } : null);
    toast.success(overlay.target ? `Đã thêm ${draft.title}.` : 'Đã lưu món.');
  }

  function removeMeal(meal: PlannedMeal) {
    if (!user || change.isPending) return;
    change.mutate(() => removePlannedMeal(user.id, meal.id), {
      onSuccess: () => toast.success('Đã bỏ món khỏi ngày này.', {
        action: { label: 'Hoàn tác', onClick: () => change.mutate(() => addPlannedMeal(user.id, meal)) },
      }),
    });
  }

  function toggleItem(item: GroceryItem) {
    if (!user || pendingChecks.includes(item.key)) return;
    toggle.mutate({ check: { item_key: item.key, amount_tag: item.amountTag }, bought: !item.checked });
  }

  function dismissOverlay() {
    if (change.isPending) return;
    setOverlay(overlay?.kind === 'edit' && overlay.backToPicker ? { kind: 'pick', target: overlay.backToPicker } : null);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-2.5">
      <header className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Thực đơn &amp; Đi chợ</h1>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-0.5 sm:w-60" role="group" aria-label="Chế độ xem">
          {views.map(({ id, label, icon: Icon }) => (
            <Button key={id} type="button" variant={mode === id ? 'default' : 'ghost'} size="sm" aria-pressed={mode === id}
              className="min-h-11 rounded-[10px] sm:min-h-9" onClick={() => setView(id)}>
              <Icon aria-hidden="true" className="size-4" /> {label}
            </Button>
          ))}
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex min-w-0 items-center justify-between gap-1 border-b border-border px-3 py-0.5 sm:px-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-semibold tabular-nums" aria-live="polite">
              {format(parseISO(monday), 'dd/MM')} – {format(parseISO(sunday), thisWeek ? 'dd/MM' : 'dd/MM/yyyy')}
            </span>
            {thisWeek && <span className="text-xs text-text-muted">Tuần này</span>}
          </div>
          <div className="flex shrink-0 items-center">
            {!thisWeek && (
              <Button type="button" variant="ghost" size="sm" className="min-h-11 px-1.5 text-xs text-primary"
                aria-label="Về tuần này" onClick={() => setWeekAnchor(null)}>Tuần này</Button>
            )}
            <Button type="button" variant="ghost" size="icon" aria-label="Tuần trước" className="min-h-11 min-w-11"
              onClick={() => setWeekAnchor(shiftRhythmDate(anchor, -7))}>
              <ChevronLeft aria-hidden="true" className="size-[18px]" />
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Tuần sau" className="min-h-11 min-w-11"
              onClick={() => setWeekAnchor(shiftRhythmDate(anchor, 7))}>
              <ChevronRight aria-hidden="true" className="size-[18px]" />
            </Button>
          </div>
        </div>
        {plan.isError ? (
          <div className="p-2"><ErrorState title="Chưa tải được thực đơn" description={plan.error.message} onRetry={() => void plan.refetch()} /></div>
        ) : (loading && !user) || plan.isLoading ? (
          <div className="p-3"><Skeleton className="h-14 rounded-xl" /></div>
        ) : !user ? (
          <div className="p-2"><ErrorState title="Bạn cần đăng nhập lại" /></div>
        ) : mode === 'plan' ? (
          <MealWeek days={days} today={today} meals={meals} recipes={catalog} busy={change.isPending}
            onAdd={beginAdding} onEdit={(recipe) => setOverlay({ kind: 'edit', recipe })} onRemove={removeMeal} />
        ) : (
          <GroceryChecklist key={monday} items={shopping} pending={pendingChecks} busy={change.isPending}
            onToggle={toggleItem} onAddMeal={() => beginAdding(thisWeek ? today : monday)} />
        )}
      </div>

      {overlay?.kind === 'pick' && (
        <RecipePicker dateLabel={mealDateLabel(overlay.target.date)} recipes={recipes} busy={change.isPending}
          activeRecipe={overlay.activeRecipe} onClose={dismissOverlay} onPick={addSavedMeal}
          onEdit={(recipe) => setOverlay({ kind: 'edit', recipe, backToPicker: overlay.target })}
          onCreate={() => setOverlay({ kind: 'edit', target: overlay.target })} />
      )}
      {overlay?.kind === 'edit' && user && (
        <RecipeEditor key={overlay.recipe?.id ?? overlay.target?.id} recipe={overlay.recipe}
          dateLabel={overlay.target ? mealDateLabel(overlay.target.date) : undefined}
          saving={change.isPending} onClose={dismissOverlay} onSave={saveRecipe} />
      )}
    </div>
  );
}
