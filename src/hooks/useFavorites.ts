// LOT 11 — Gestion des favoris artisans
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { AuthContextValue } from "../types/auth";
import { useAuth } from "./useAuth";

export interface FavoriteArtisan {
  id: string;
  artisan_id: string;
  created_at: string;
  artisan?: {
    id: string;
    full_name: string | null;
    city: string | null;
    quartier: string | null;
    avatar_url: string | null;
    rating_avg: number | null;
    is_verified: boolean | null;
    is_available: boolean | null;
  };
}

export function useFavorites() {
  const auth: AuthContextValue = useAuth();
  const [favorites, setFavorites] = useState<FavoriteArtisan[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFavorites = useCallback(async () => {
    if (!auth.user) return;
    setIsLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("artisan_favorites")
      .select(`
        id, artisan_id, created_at,
        artisan:artisan_id (
          id, full_name, city, quartier,
          avatar_url, rating_avg, is_verified, is_available
        )
      `)
      .eq("client_id", auth.user.id)
      .order("created_at", { ascending: false });

    setIsLoading(false);
    if (err) {
      setError(err.message);
    } else {
      setFavorites((data ?? []) as unknown as FavoriteArtisan[]);
    }
  }, [auth.user]);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const isFavorite = useCallback(
    (artisanId: string) => favorites.some(f => f.artisan_id === artisanId),
    [favorites]
  );

  const toggleFavorite = useCallback(async (artisanId: string): Promise<boolean> => {
    if (!auth.user) return false;

    const existing = favorites.find(f => f.artisan_id === artisanId);

    if (existing) {
      const { error: err } = await supabase
        .from("artisan_favorites")
        .delete()
        .eq("id", existing.id);
      if (!err) {
        setFavorites(prev => prev.filter(f => f.id !== existing.id));
        return false;
      }
    } else {
      const { data, error: err } = await supabase
        .from("artisan_favorites")
        .insert({ client_id: auth.user.id, artisan_id: artisanId })
        .select("id, artisan_id, created_at")
        .single();
      if (!err && data) {
        setFavorites(prev => [data as FavoriteArtisan, ...prev]);
        return true;
      }
    }
    return !existing;
  }, [auth.user, favorites]);

  return { favorites, isLoading, error, isFavorite, toggleFavorite, refresh: fetchFavorites };
}
