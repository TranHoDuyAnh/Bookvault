import { createClient } from '@/lib/supabase/client';
import type { WishlistDraft, WishlistItem } from '@/types/wishlist';

export type WishlistChanges = Partial<WishlistDraft & Pick<WishlistItem, 'status' | 'saved_amount'>>;

function wishlistError(error: { code: string; message: string }) {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return new Error('Để bật Muốn mua, hãy chạy SQL trong db/14-wishlist.md trên Supabase.');
  }
  return new Error(error.message);
}

export async function getWishlist(userId: string): Promise<WishlistItem[]> {
  const supabase = createClient();
  const rows: WishlistItem[] = [];
  const pageSize = 500;
  while (true) {
    const { data, error } = await supabase.from('wishlist_items').select('*').eq('user_id', userId)
      .order('created_at', { ascending: false }).order('id').range(rows.length, rows.length + pageSize - 1);
    if (error) throw wishlistError(error);
    rows.push(...data as WishlistItem[]);
    if (data.length < pageSize) return rows;
  }
}

export async function createWishlistItem(userId: string, draft: WishlistDraft): Promise<WishlistItem> {
  const { data, error } = await createClient().from('wishlist_items').insert({ ...draft, user_id: userId } as never)
    .select('*').single();
  if (error) throw wishlistError(error);
  return data as WishlistItem;
}

export async function updateWishlistItem(userId: string, item: WishlistItem, changes: WishlistChanges): Promise<WishlistItem> {
  const { data, error } = await createClient().from('wishlist_items').update(changes as never)
    .eq('user_id', userId).eq('id', item.id).eq('updated_at', item.updated_at).select('*').maybeSingle();
  if (error) throw wishlistError(error);
  if (!data) throw new Error('Món này vừa thay đổi. Hãy mở lại mục rồi thử lại.');
  return data as WishlistItem;
}
