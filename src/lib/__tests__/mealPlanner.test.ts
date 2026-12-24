import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  buildGroceryList, groceryQuantityLabel, parseMealQuantity, type MealRecipe, type PlannedMeal,
} from '../mealPlanner.ts';

const recipes: MealRecipe[] = [
  { id: 'soup', title: 'Canh', ingredients: [
    { name: 'Cà chua', quantity: 350, unit: 'g' },
    { name: 'Sữa', quantity: 200, unit: 'ml' },
    { name: 'Tiêu', quantity: null, unit: '' },
  ] },
  { id: 'roast', title: 'Gà nướng', ingredients: [
    { name: ' CÀ   CHUA ', quantity: 0.5, unit: 'kg' },
    { name: 'Cà chua', quantity: 2, unit: 'quả' },
    { name: 'Sữa', quantity: 1, unit: 'lít' },
    { name: 'Tiêu', quantity: null, unit: '' },
  ] },
];

function meal(recipe_id: string, id = recipe_id): PlannedMeal {
  return { id, recipe_id, meal_date: '2027-01-04' };
}

it('combines repeat meals and compatible metric units, keeping units such as quả separate', () => {
  const items = buildGroceryList(recipes, [meal('soup'), meal('soup', 'repeat'), meal('roast')], []);
  assert.deepEqual(items.map((item) => [item.name, item.quantity, item.unit, groceryQuantityLabel(item)]), [
    ['Cà chua', 1200, 'g', '1,2 kg'],
    ['Cà chua', 2, 'quả', '2 quả'],
    ['Sữa', 1400, 'ml', '1,4 lít'],
    ['Tiêu', null, '', ''],
  ]);
});

it('retains a check while the required amount is unchanged and reopens it after menu changes', () => {
  const meals = [meal('soup')];
  const tomato = buildGroceryList(recipes, meals, [])[0];
  const checks = [{ item_key: tomato.key, amount_tag: tomato.amountTag }];
  assert.equal(buildGroceryList(recipes, meals, checks)[0].checked, true);
  assert.equal(buildGroceryList(recipes, [...meals, meal('soup', 'repeat')], checks)[0].checked, false);
  assert.deepEqual(buildGroceryList(recipes, [], checks), []);
});

it('accepts local decimal input and unspecified amounts, and rejects invalid quantities', () => {
  assert.equal(parseMealQuantity('0,5'), 0.5);
  assert.equal(parseMealQuantity('  '), null);
  for (const value of ['0', '-1', '1,2,3', '0,0001', '1e3']) {
    assert.throws(() => parseMealQuantity(value));
  }
});
