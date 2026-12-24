import type { GroceryItem } from './mealPlanner.ts';
import { fold } from './search.ts';

const categories = [
  { id: 'produce', label: 'Rau củ' },
  { id: 'meat-fish', label: 'Thịt cá' },
  { id: 'seasonings', label: 'Gia vị' },
  { id: 'other', label: 'Khác' },
] as const;

type Category = (typeof categories)[number]['id'];

function nameStartsWith(terms: string[]) {
  return new RegExp(`^(?:${terms.join('|')})\\b`);
}

const seasonings = nameStartsWith([
  'nuoc mam', 'nuoc tuong', 'nuoc cham', 'nuoc mau', 'xi dau', 'tuong', 'sot', 'mam', 'giam',
  'dau an', 'dau hao', 'dau me', 'dau olive', 'dau o liu', 'dau dua', 'dau thuc vat', 'dau nanh',
  'dau huong duong', 'dau gao', 'dau phong', 'dau lac', 'muoi', 'duong', 'tieu', 'ot bot', 'ot kho', 'sa te',
  'bot ngot', 'mi chinh', 'hat nem', 'bot nem', 'bot canh', 'bot toi', 'bot hanh', 'bot gung', 'bot nghe',
  'bot ca ri', 'ngu vi huong', 'gia vi', 'mat ong', 'que', 'hoi', 'dinh huong',
]);
const produce = nameStartsWith([
  'rau', 'cai', 'bap cai', 'bong cai', 'sup lo', 'xa lach', 'mong toi', 'muop', 'bau', 'bi', 'kho qua',
  'ca chua', 'ca rot', 'ca tim', 'ca phao', 'ca bat', 'ca na', 'khoai', 'nam', 'mang',
  'cu sen', 'cu cai', 'cu den', 'cu dau', 'hanh', 'toi', 'gung', 'sa', 'nghe', 'ot', 'ngo', 'bap',
  'dau que', 'dau bap', 'dau ha lan', 'dau co ve', 'chanh', 'tac', 'cam', 'quyt', 'buoi', 'tao', 'le',
  'oi', 'xoai', 'chuoi', 'thanh long', 'du du', 'dua', 'thom', 'nho', 'dau tay', 'viet quat',
]);
const meatFish = nameStartsWith([
  'thit', 'ga', 'vit', 'ngan', 'heo', 'lon', 'bo', 'be', 'de', 'cuu', 'suon', 'ba chi', 'ba roi', 'ca',
  'tom', 'tep', 'cua', 'ghe', 'muc', 'bach tuoc', 'ngheu', 'ngao', 'so', 'hen', 'hau', 'oc', 'luon',
  'ech', 'hai san', 'gia cam', 'xa xiu', 'xuc xich', 'lap xuong',
]);

function categoryFor(name: string): Category {
  const normalized = name.normalize('NFC').trim().toLowerCase();
  const words = fold(normalized).replace(/[^a-z0-9]+/g, ' ').trim();

  // Preserve accented meanings that would otherwise match a meat or fish prefix.
  if (/^bơ (sáp|trái|quả)(?:\s|$)/.test(normalized)) return 'produce';
  if (/^(giá|đậu đũa)(?:[^\p{L}]|$)/u.test(normalized) || /^gia do\b/.test(words)) return 'produce';
  if (/^(bơ|cà phê)(?:[^\p{L}]|$)/u.test(normalized) || /^ca phe\b/.test(words)) return 'other';
  if (seasonings.test(words)) return 'seasonings';
  if (produce.test(words)) return 'produce';
  if (meatFish.test(words)) return 'meat-fish';
  return 'other';
}

export function groupGroceryItems(items: GroceryItem[]) {
  const byCategory = new Map<Category, GroceryItem[]>(categories.map((category) => [category.id, []]));
  for (const item of items) byCategory.get(categoryFor(item.name))?.push(item);

  return categories.flatMap((category) => {
    const members = byCategory.get(category.id);
    return members?.length ? [{ ...category, items: members }] : [];
  });
}
