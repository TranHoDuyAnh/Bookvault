'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/hooks/useUser';
import { createWishlistItem, getWishlist, updateWishlistItem, type WishlistChanges } from '@/services/wishlist';
import type { WishlistDraft, WishlistItem } from '@/types/wishlist';

const wishlistKey = (userId?: string) => ['wishlist-items', userId] as const;

export function useWishlist() {
  const { user, loading } = useUser();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const items = useQuery({
    queryKey: wishlistKey(userId),
    queryFn: () => userId ? getWishlist(userId) : Promise.resolve([]),
    enabled: !!userId,
    retry: false,
  });

  async function cacheItem(item: WishlistItem) {
    const key = wishlistKey(item.user_id);
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<WishlistItem[]>(key, (rows = []) => [item, ...rows.filter(({ id }) => id !== item.id)]);
    void queryClient.invalidateQueries({ queryKey: key });
  }

  const create = useMutation({
    mutationFn: (draft: WishlistDraft) => {
      if (!userId) throw new Error('Bạn cần đăng nhập.');
      return createWishlistItem(userId, draft);
    },
    onSuccess: cacheItem,
  });

  const update = useMutation({
    mutationFn: ({ item, changes }: { item: WishlistItem; changes: WishlistChanges }) => {
      if (!userId || userId !== item.user_id) throw new Error('Bạn cần đăng nhập lại.');
      return updateWishlistItem(userId, item, changes);
    },
    onSuccess: cacheItem,
    onError: (_, { item }) => queryClient.invalidateQueries({ queryKey: wishlistKey(item.user_id) }),
  });

  return { items, loading, create, update };
}
