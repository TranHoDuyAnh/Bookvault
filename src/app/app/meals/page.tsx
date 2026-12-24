'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { format, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Pencil, Plus, ShoppingBasket, X } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { RecipeEditor } from '@/components/meals/RecipeEditor';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMealPlanner } from '@/hooks/useMealPlanner';
import { useUser } from '@/hooks/useUser';
import { buildGroceryList, groceryQuantityLabel, type GroceryItem, type MealRecipe } from '@/lib/mealPlanner';
import { rhythmToday, rhythmWeekDates, shiftRhythmDate } from '@/lib/rhythm';
import { cn } from '@/lib/utils';
import { addPlannedMeal, removePlannedMeal, saveMealRecipe } from '@/services/mealPlanner';

type View = 'plan' | 'shop';
const mobileMedia = '(pointer: coarse) and (hover: none), (width < 40rem)';
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function subscribeScreen(update: () => void) {
  const media = window.matchMedia(mobileMedia);
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

export default function MealsPage() {
  const { user, loading } = useUser();
  const mobile = useSyncExternalStore(subscribeScreen, () => window.matchMedia(mobileMedia).matches, () => false);
  const [view, setView] = useState<View | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [recipeId, setRecipeId] = useState('');
  const [editor, setEditor] = useState<{ recipe?: MealRecipe } | null>(null);
  const today = rhythmToday();
  const day = selectedDay ?? today;
  const days = rhythmWeekDates(day);
  const monday = days[0];
  const sunday = days[6];
  const thisWeek = today >= monday && today <= sunday;
  const mode = view ?? (mobile ? 'shop' : 'plan');
  const { plan, change, toggle, pendingChecks } = useMealPlanner(user?.id, monday, sunday);
  const recipes = plan.data?.recipes ?? [];
  const meals = plan.data?.meals ?? [];
  const catalog = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const selectedRecipe = catalog.get(recipeId);
  const dayMeals = meals.filter((meal) => meal.meal_date === day);
  const shopping = buildGroceryList(recipes, meals, plan.data?.checks ?? []);
  const bought = shopping.filter((item) => item.checked);
  const toBuy = shopping.filter((item) => !item.checked);

  function addMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !selectedRecipe || change.isPending) return;
    const meal = { id: crypto.randomUUID(), meal_date: day, recipe_id: selectedRecipe.id };
    change.mutate(() => addPlannedMeal(user.id, meal));
  }

  function toggleItem(item: GroceryItem) {
    if (!user || pendingChecks.includes(item.key)) return;
    toggle.mutate({ check: { item_key: item.key, amount_tag: item.amountTag }, bought: !item.checked });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 sm:space-y-4">
      <h1 className="app-page-title">Thực đơn &amp; Đi chợ</h1>
      <div className="flex items-center justify-between gap-1 rounded-2xl border border-border bg-card px-1 py-1">
        <Button type="button" variant="ghost" size="icon" aria-label="Tuần trước" onClick={() => setSelectedDay(shiftRhythmDate(day, -7))}>
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
        <div className="text-center">
          <p className="text-sm font-semibold tabular-nums" aria-live="polite">
            {format(parseISO(monday), 'dd/MM')} – {format(parseISO(sunday), 'dd/MM/yyyy')}
          </p>
          {thisWeek ? <p className="text-xs text-text-muted">Tuần này</p> : (
            <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setSelectedDay(null)}>Về tuần này</button>
          )}
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Tuần sau" onClick={() => setSelectedDay(shiftRhythmDate(day, 7))}>
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="group" aria-label="Chế độ xem">
        <Button type="button" variant={mode === 'plan' ? 'default' : 'ghost'} size="sm" aria-pressed={mode === 'plan'} onClick={() => setView('plan')}>
          <CalendarDays aria-hidden="true" className="size-4" /> Thực đơn
        </Button>
        <Button type="button" variant={mode === 'shop' ? 'default' : 'ghost'} size="sm" aria-pressed={mode === 'shop'} onClick={() => setView('shop')}>
          <ShoppingBasket aria-hidden="true" className="size-4" /> Đi chợ
        </Button>
      </div>

      {plan.isError ? (
        <ErrorState title="Chưa tải được thực đơn" description={plan.error.message} onRetry={() => void plan.refetch()} />
      ) : (loading && !user) || plan.isLoading ? (
        <Skeleton className="h-28 rounded-2xl" />
      ) : !user ? (
        <ErrorState title="Bạn cần đăng nhập lại" />
      ) : mode === 'plan' ? (
        <section aria-labelledby="meal-plan-date" className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1" aria-label="Ngày trong tuần" role="group">
            {days.map((date, index) => (
              <button key={date} type="button" aria-pressed={day === date} aria-current={date === today ? 'date' : undefined}
                aria-label={format(parseISO(date), 'EEEE, dd/MM/yyyy', { locale: vi })}
                className={cn('grid min-h-11 cursor-pointer place-content-center rounded-xl text-center text-xs tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
                  date === day ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-accent')}
                onClick={() => { setSelectedDay(date); setRecipeId(''); }}>
                <span>{weekdays[index]}</span>
                <span className="text-sm font-bold">{Number(date.slice(-2))}</span>
                <span aria-hidden="true" className={cn('mx-auto h-1 w-1 rounded-full', meals.some((meal) => meal.meal_date === date) && 'bg-current')} />
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <h2 id="meal-plan-date" className="text-sm font-semibold first-letter:uppercase">{format(parseISO(day), 'EEEE, dd/MM', { locale: vi })}</h2>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditor({})}>
              <Plus aria-hidden="true" className="size-4" /> Tạo món
            </Button>
          </div>

          {recipes.length > 0 ? (
            <form onSubmit={addMeal} className="flex items-center gap-1.5">
              <Select aria-label="Chọn món" value={selectedRecipe ? recipeId : ''} disabled={change.isPending}
                onChange={(event) => setRecipeId(event.target.value)}>
                <option value="">Chọn món…</option>
                {recipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{recipe.title}</option>)}
              </Select>
              {selectedRecipe && (
                <Button type="button" variant="ghost" size="icon" aria-label={`Sửa ${selectedRecipe.title}`}
                  onClick={() => setEditor({ recipe: selectedRecipe })}>
                  <Pencil aria-hidden="true" className="size-4" />
                </Button>
              )}
              <Button type="submit" size="sm" disabled={!selectedRecipe || change.isPending}>Thêm</Button>
            </form>
          ) : <p className="text-sm text-text-muted">Tạo món đầu tiên và nhập nguyên liệu, rồi thêm món vào ngày bạn sẽ nấu.</p>}

          {dayMeals.length > 0 && (
            <ul aria-label="Món đã lên lịch" className="divide-y divide-border border-t border-border">
              {dayMeals.map((meal) => {
                const recipe = catalog.get(meal.recipe_id);
                if (!recipe) return null;
                return (
                  <li key={meal.id} className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 wrap-break-word py-2 text-sm font-medium">{recipe.title}</p>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Bỏ ${recipe.title} khỏi ngày này`}
                      disabled={change.isPending} onClick={() => change.mutate(() => removePlannedMeal(user.id, meal.id))}>
                      <X aria-hidden="true" className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <section aria-labelledby="grocery-heading" className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
            <h2 id="grocery-heading" className="text-sm font-semibold">Danh sách đi chợ</h2>
            {shopping.length > 0 && (
              <p role="status" className="text-xs tabular-nums text-text-muted">
                {pendingChecks.length > 0 ? 'Đang lưu…' : `${bought.length}/${shopping.length} đã mua`}
              </p>
            )}
          </div>
          {!shopping.length ? (
            <div className="space-y-2 px-3 pb-4 sm:px-4">
              <p className="text-sm text-text-muted">Thêm món vào thực đơn tuần để tạo danh sách đi chợ.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setView('plan')}>Mở thực đơn</Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {toBuy.length > 0 ? <GroceryRows items={toBuy} pending={pendingChecks} onToggle={toggleItem} /> : (
                <p className="px-3 py-3 text-sm text-success sm:px-4">Đã mua đủ cho tuần này.</p>
              )}
              {bought.length > 0 && (
                <details>
                  <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-medium text-text-muted sm:px-4">Đã mua ({bought.length})</summary>
                  <GroceryRows items={bought} pending={pendingChecks} onToggle={toggleItem} />
                </details>
              )}
            </div>
          )}
        </section>
      )}

      {editor && user && (
        <RecipeEditor key={editor.recipe?.id ?? 'new'} recipe={editor.recipe} saving={change.isPending}
          onClose={() => { if (!change.isPending) setEditor(null); }}
          onSave={async (draft) => {
            const recipe = await change.mutateAsync(() => saveMealRecipe(user.id, draft, editor.recipe?.id));
            if (recipe) setRecipeId(recipe.id);
            setEditor(null);
          }} />
      )}
    </div>
  );
}

function GroceryRows({ items, pending, onToggle }: {
  items: GroceryItem[];
  pending: (string | undefined)[];
  onToggle: (item: GroceryItem) => void;
}) {
  return (
    <ul className="divide-y divide-border px-3 sm:px-4">
      {items.map((item) => {
        const quantity = groceryQuantityLabel(item);
        return (
          <li key={item.key}>
            <button type="button" role="checkbox" aria-checked={item.checked} disabled={pending.includes(item.key)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-wait"
              onClick={() => onToggle(item)}>
              <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border', item.checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                {item.checked && <Check aria-hidden="true" className="size-3.5" />}
              </span>
              <span className={cn('min-w-0 flex-1 wrap-break-word text-sm', item.checked && 'text-text-muted line-through')}>{item.name}</span>
              {quantity && <span className="max-w-28 text-right text-xs tabular-nums text-text-muted">{quantity}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
