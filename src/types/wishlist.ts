export type WishlistPriority = 'NEED_SOON' | 'USEFUL' | 'NICE_TO_HAVE';
export type WishlistStatus = 'WATCHING' | 'PURCHASED' | 'DISMISSED';

export interface WishlistDraft {
  title: string;
  priority: WishlistPriority;
  target_price: number | null;
  purchase_date: string | null;
  savings_goal: number | null;
  review_on: string | null;
  image_url: string | null;
  product_url: string | null;
}

export interface WishlistItem extends WishlistDraft {
  id: string;
  user_id: string;
  saved_amount: number;
  status: WishlistStatus;
  created_at: string;
  updated_at: string;
}
