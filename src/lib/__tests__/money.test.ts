import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hexToHsv, hsvToHex } from '../color.ts';
import { isMoneyDate, moneyIconInk, moneyMonth, parseMoneyAmount, summarizeMoney } from '../money.ts';
import type { MoneyEntry } from '../../types/money.ts';

describe('personal ledger amounts and dates', () => {
  it('accepts positive whole dong and conventional grouped input without treating fractions as thousands', () => {
    for (const valid of ['45000', '45.000', '45,000', '45 000']) assert.equal(parseMoneyAmount(valid), 45_000);
    for (const invalid of ['0', '-10', '1.5', '1,00', '1,000.000', '1e4', '1000000000000']) assert.equal(parseMoneyAmount(invalid), null);
  });

  it('keeps February and year-end boundaries on their civil dates', () => {
    assert.deepEqual(moneyMonth('2028-02'), { first: '2028-02-01', last: '2028-02-29' });
    assert.deepEqual(moneyMonth('2026-12'), { first: '2026-12-01', last: '2026-12-31' });
    assert.equal(isMoneyDate('2026-02-29'), false);
    assert.equal(isMoneyDate('2028-02-29'), true);
  });

  it('adds exact totals by direction and category even when the combined total exceeds number precision', () => {
    const entry: MoneyEntry = { id: '1', kind: 'INCOME', category_id: 'salary', amount: 999_999_999_999, entry_date: '2026-12-03', note: null };
    const entries: MoneyEntry[] = Array.from({ length: 10_000 }, () => entry);
    entries.push({ ...entry, kind: 'EXPENSE', category_id: 'meals', amount: 45_000 });
    const result = summarizeMoney(entries);
    assert.equal(result.totals.INCOME, BigInt('9999999999990000'));
    assert.equal(result.byCategory.EXPENSE.get('meals'), BigInt(45_000));
    assert.equal(result.net, BigInt('9999999999945000'));
  });
});

describe('category colors', () => {
  it('preserves stored custom colors and picks the correct hue and shade', () => {
    for (const hex of ['#000000', '#ffffff', '#828282', '#1ac694', '#ff6000', '#b100f0', '#5688e9']) {
      assert.equal(hsvToHex(hexToHsv(hex)), hex);
    }
    assert.equal(hsvToHex({ hue: 240, saturation: 100, brightness: 100 }), '#0000ff');
    assert.equal(hsvToHex({ hue: 120, saturation: 50, brightness: 50 }), '#408040');
    assert.equal(hsvToHex({ hue: 360, saturation: 100, brightness: 100 }), '#ff0000');
  });

  it('chooses contrasting icon ink for dark and very light colors', () => {
    assert.equal(moneyIconInk('#000000'), '#ffffff');
    assert.equal(moneyIconInk('#fff485'), '#000000');
  });
});
