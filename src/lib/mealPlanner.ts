export interface MealIngredient {
  name: string;
  quantity: number | null;
  unit: string;
}

export interface MealRecipe {
  id: string;
  title: string;
  ingredients: MealIngredient[];
}

export interface PlannedMeal {
  id: string;
  meal_date: string;
  recipe_id: string;
}

export interface GroceryCheck {
  item_key: string;
  amount_tag: string;
}

export interface GroceryItem extends MealIngredient {
  key: string;
  amountTag: string;
  checked: boolean;
}

function ingredientKey(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}

const units = new Map<string, [string, number]>([
  ['g', ['g', 1]], ['gram', ['g', 1]], ['gam', ['g', 1]], ['gr', ['g', 1]],
  ['kg', ['g', 1000]], ['ký', ['g', 1000]], ['kí', ['g', 1000]],
  ['ml', ['ml', 1]], ['l', ['ml', 1000]], ['lít', ['ml', 1000]],
]);

const numberLabel = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });

export function groceryQuantityLabel({ quantity, unit }: MealIngredient) {
  if (quantity === null) return unit || '';
  if (quantity >= 1000 && (unit === 'g' || unit === 'ml')) {
    return `${numberLabel.format(quantity / 1000)} ${unit === 'g' ? 'kg' : 'lít'}`;
  }
  return [numberLabel.format(quantity), unit].filter(Boolean).join(' ');
}

export function parseMealQuantity(input: string) {
  const value = input.trim();
  if (!value) return null;
  const number = Number(value.replace(',', '.'));
  if (!/^\d+(?:[.,]\d{1,3})?$/.test(value) || number <= 0 || number > 1_000_000) {
    throw new Error('Số lượng cần lớn hơn 0 và có tối đa 3 chữ số thập phân, ví dụ 0,5.');
  }
  return number;
}

export function buildGroceryList(recipes: MealRecipe[], meals: PlannedMeal[], checks: GroceryCheck[]): GroceryItem[] {
  const catalog = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const amounts = new Map<string, MealIngredient>();
  const checked = new Map(checks.map((check) => [check.item_key, check.amount_tag]));

  for (const meal of meals) {
    for (const ingredient of catalog.get(meal.recipe_id)?.ingredients ?? []) {
      const normalizedUnit = ingredientKey(ingredient.unit);
      const [unit, factor] = units.get(normalizedUnit) ?? [normalizedUnit, 1];
      const amount = ingredient.quantity;
      const quantified = amount !== null;
      const key = JSON.stringify([ingredientKey(ingredient.name), quantified ? unit : normalizedUnit, quantified]);
      const previous = amounts.get(key);
      amounts.set(key, {
        name: previous?.name ?? ingredient.name,
        quantity: quantified ? (previous?.quantity ?? 0) + amount * factor : null,
        unit: quantified ? unit : normalizedUnit,
      });
    }
  }

  return Array.from(amounts, ([key, ingredient]) => {
    const quantity = ingredient.quantity === null ? null : Number(ingredient.quantity.toFixed(3));
    const amountTag = quantity === null ? 'undetermined' : String(quantity);
    return { ...ingredient, quantity, key, amountTag, checked: checked.get(key) === amountTag };
  }).sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.unit.localeCompare(b.unit, 'vi'));
}
