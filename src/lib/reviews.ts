// Bibliothèque avis — Mission 010

import { supabase } from './supabase';
export { formatRating, formatRecommendation, getRatingStars, computeCriteriaAvg } from './reviewUtils';
import type {
  ArtisanPublicProfile,
  ArtisanReviewsDashboard,
  AfterSalesRequest,
  AfterSalesType,
  ReviewReportReason,
  CriteriaAvg,
} from '../types/reviews';

// ─── Vérification éligibilité ────────────────────────────────────────────────

export async function checkReviewEligibility(bookingId: string): Promise<{
  eligible: boolean;
  reason?: string;
  artisanId?: string;
}> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { eligible: false, reason: 'not_authenticated' };

  const { data, error } = await supabase.rpc('check_review_eligibility', {
    p_booking_id: bookingId,
    p_client_id:  user.id,
  });

  if (error) return { eligible: false, reason: 'rpc_error' };

  return {
    eligible:  data.eligible as boolean,
    reason:    data.reason as string | undefined,
    artisanId: data.artisan_id as string | undefined,
  };
}

// ─── Soumettre un avis ───────────────────────────────────────────────────────

export async function submitReview(params: {
  bookingId: string;
  rating: number;
  title?: string;
  body?: string;
  wouldRecommend?: boolean;
  criteria?: Partial<Record<'quality' | 'punctuality' | 'communication' | 'value', number>>;
}): Promise<{ success: boolean; reviewId?: string; reason?: string }> {
  const { data, error } = await supabase.rpc('submit_review', {
    p_booking_id:     params.bookingId,
    p_rating:         params.rating,
    p_title:          params.title ?? null,
    p_body:           params.body ?? null,
    p_would_recommend: params.wouldRecommend ?? true,
    p_criteria:       params.criteria ?? {},
  });

  if (error) return { success: false, reason: error.message };

  return {
    success:  data.success as boolean,
    reviewId: data.review_id as string | undefined,
    reason:   data.reason as string | undefined,
  };
}

// ─── Profil public enrichi ───────────────────────────────────────────────────

export async function getArtisanPublicProfile(artisanId: string): Promise<ArtisanPublicProfile | null> {
  const { data, error } = await supabase.rpc('get_artisan_public_profile', {
    p_artisan_id: artisanId,
  });

  if (error || !data?.found) return null;
  return data as ArtisanPublicProfile;
}

// ─── Tableau de bord artisan ──────────────────────────────────────────────────

export async function getArtisanReviewsDashboard(): Promise<ArtisanReviewsDashboard | null> {
  const { data, error } = await supabase.rpc('get_artisan_reviews_dashboard');
  if (error || !data?.success) return null;
  return data as ArtisanReviewsDashboard;
}

// ─── Répondre à un avis ───────────────────────────────────────────────────────

export async function respondToReview(
  reviewId: string,
  body: string,
): Promise<{ success: boolean; reason?: string }> {
  const { data, error } = await supabase.rpc('respond_to_review', {
    p_review_id: reviewId,
    p_body:      body,
  });

  if (error) return { success: false, reason: error.message };
  return { success: data.success as boolean, reason: data.reason as string | undefined };
}

// ─── Signaler un avis ────────────────────────────────────────────────────────

export async function reportReview(
  reviewId: string,
  reason: ReviewReportReason,
  details?: string,
): Promise<{ success: boolean; reason?: string }> {
  const { data, error } = await supabase.rpc('report_review', {
    p_review_id: reviewId,
    p_reason:    reason,
    p_details:   details ?? null,
  });

  if (error) return { success: false, reason: error.message };
  return { success: data.success as boolean, reason: data.reason as string | undefined };
}

// ─── Feedback artisan (privé) ────────────────────────────────────────────────

export async function submitArtisanFeedback(params: {
  bookingId: string;
  communication: number;
  punctuality: number;
  paymentEase: number;
  wouldWorkAgain?: boolean;
  privateNotes?: string;
}): Promise<{ success: boolean; reason?: string }> {
  const { data, error } = await supabase.rpc('submit_artisan_feedback', {
    p_booking_id:       params.bookingId,
    p_communication:    params.communication,
    p_punctuality:      params.punctuality,
    p_payment_ease:     params.paymentEase,
    p_would_work_again: params.wouldWorkAgain ?? true,
    p_private_notes:    params.privateNotes ?? null,
  });

  if (error) return { success: false, reason: error.message };
  return { success: data.success as boolean };
}

// ─── Après-vente ─────────────────────────────────────────────────────────────

export async function getAfterSalesRequests(role: 'client' | 'artisan'): Promise<AfterSalesRequest[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  if (role === 'client') {
    const { data } = await supabase
      .from('after_sales_requests')
      .select('*')
      .eq('client_id', user.id)
      .order('created_at', { ascending: false });
    return (data ?? []) as AfterSalesRequest[];
  } else {
    const { data: artisan } = await supabase
      .from('artisans')
      .select('id')
      .eq('user_id', user.id)
      .single();
    if (!artisan) return [];

    const { data } = await supabase
      .from('after_sales_requests')
      .select('*')
      .eq('artisan_id', artisan.id)
      .order('created_at', { ascending: false });
    return (data ?? []) as AfterSalesRequest[];
  }
}

export async function createAfterSalesRequest(params: {
  bookingId: string;
  artisanId: string;
  type: AfterSalesType;
  description: string;
  mediaUrls?: string[];
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'not_authenticated' };

  const { data, error } = await supabase
    .from('after_sales_requests')
    .insert({
      booking_id:  params.bookingId,
      client_id:   user.id,
      artisan_id:  params.artisanId,
      type:        params.type,
      description: params.description,
      media_urls:  params.mediaUrls ?? [],
    })
    .select('id')
    .single();

  if (error) return { success: false, error: error.message };
  return { success: true, id: data.id };
}

