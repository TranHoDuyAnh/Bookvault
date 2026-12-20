import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWishlistItems, wishlistHttpsUrl, wishlistReviewDate, wishlistReviewLabel, wishlistSavings } from '../wishlist.ts';
import type { WishlistItem } from '../../types/wishlist.ts';

const item: WishlistItem = {
  id: 'sample', user_id: 'owner', title: 'Tai nghe', priority: 'USEFUL', status: 'WATCHING',
  target_price: null, purchase_date: null, savings_goal: null, saved_amount: 0, review_on: null,
  image_url: null, product_url: null, created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-20T00:00:00Z',
};

test('uses price as the default savings goal, supports an override and floors remaining funds at zero', () => {
  assert.deepEqual(wishlistSavings({ ...item, saved_amount: 500_000 }), { goal: null, remaining: null });
  assert.deepEqual(wishlistSavings({ ...item, target_price: 2_500_000, saved_amount: 1_200_000 }), { goal: 2_500_000, remaining: 1_300_000 });
  assert.deepEqual(wishlistSavings({ ...item, target_price: 2_500_000, savings_goal: 1_000_000, saved_amount: 1_200_000 }), { goal: 1_000_000, remaining: 0 });
});

test('counts calendar days across the new year and keeps the due label on overdue items', () => {
  assert.equal(wishlistReviewDate('2026-12-30', 3), '2027-01-02');
  assert.equal(wishlistReviewLabel('2027-01-02', '2026-12-30'), 'Cân nhắc còn 3 ngày');
  assert.equal(wishlistReviewLabel('2027-01-02', '2027-01-02'), 'Đến lúc xem lại');
  assert.equal(wishlistReviewLabel('2027-01-02', '2027-01-03'), 'Đến lúc xem lại');
});

test('sorts open items by priority before purchase date, with undated items last in each priority', () => {
  const rows: WishlistItem[] = [
    { ...item, id: 'undated' },
    { ...item, id: 'dated', purchase_date: '2027-01-05' },
    { ...item, id: 'urgent', priority: 'NEED_SOON' },
    { ...item, id: 'bought', priority: 'NEED_SOON', status: 'PURCHASED' },
  ];
  assert.deepEqual(rows.sort(compareWishlistItems).map(({ id }) => id), ['urgent', 'dated', 'undated', 'bought']);
});

test('accepts HTTPS product images and removes surrounding whitespace', () => {
  assert.equal(wishlistHttpsUrl(' https://example.test/a b.png '), 'https://example.test/a%20b.png');
  assert.equal(wishlistHttpsUrl('http://example.test/a.png'), null);
  assert.equal(wishlistHttpsUrl('https://name:pass@example.test/a.png'), null);
  assert.equal(wishlistHttpsUrl('javascript:alert(1)'), null);
});
