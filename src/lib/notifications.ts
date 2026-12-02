import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from './supabase';
import type {
  AppNotification,
  NotificationPreferences,
  PushToken,
  PushPlatform,
} from '../types/messaging';

// ─── Push registration (backward-compat export) ─────────────────────────────

export type PushRegistrationResult =
  | { success: true; token: string }
  | { success: false; reason: string };

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (!Device.isDevice) {
    return { success: false, reason: "not_a_device" };
  }

  // EAS projectId requis — son absence retourne une erreur gracieuse
  type ExtraConfig = { eas?: { projectId?: string } };
  const extraConfig = Constants.expoConfig?.extra as ExtraConfig | undefined;
  const projectId: string | undefined =
    extraConfig?.eas?.projectId ?? Constants.easConfig?.projectId;

  if (!projectId) {
    return { success: false, reason: "no_eas_project_id" };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return { success: false, reason: "permission_denied" };
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Meetisan",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#F35B04",
      });
    }

    const platform =
      Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";

    await supabase.from("push_tokens").upsert(
      { token, platform, is_active: true },
      { onConflict: "token" }
    );

    return { success: true, token };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "unknown_error";
    return { success: false, reason };
  }
}

// ─── Notifications in-app ───────────────────────────────────────────────────

export async function getNotifications(
  limit = 30,
  unreadOnly = false
): Promise<AppNotification[]> {
  let query = supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (unreadOnly) {
    query = query.eq('is_read', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function getUnreadCount(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId);
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('is_read', false);
  if (error) throw error;
}

// ─── Préférences ────────────────────────────────────────────────────────────

export async function getNotificationPreferences(): Promise<NotificationPreferences | null> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .single();

  if (error && error.code === 'PGRST116') return null;
  if (error) throw error;
  return data as NotificationPreferences;
}

export async function upsertNotificationPreferences(
  prefs: Partial<Omit<NotificationPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<NotificationPreferences> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Non authentifié');

  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert(
      { user_id: session.session.user.id, ...prefs },
      { onConflict: 'user_id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data as NotificationPreferences;
}

// ─── Tokens push ────────────────────────────────────────────────────────────

export async function registerPushToken(
  token: string,
  platform: PushPlatform
): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .upsert(
      { token, platform, is_active: true },
      { onConflict: 'token' }
    );
  if (error) throw error;
}

export async function deactivatePushToken(token: string): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .update({ is_active: false })
    .eq('token', token);
  if (error) throw error;
}

export async function getActivePushTokens(): Promise<PushToken[]> {
  const { data, error } = await supabase
    .from('push_tokens')
    .select('*')
    .eq('is_active', true);
  if (error) throw error;
  return (data ?? []) as PushToken[];
}

// ─── LOT 18 — Notifications intelligentes (M011) ────────────────────────────

type NotifType =
  | 'warranty_expiry'
  | 'maintenance_reminder'
  | 'loyalty_points_earned'
  | 'loyalty_tier_change'
  | 'referral_validated';

interface CreateNotifOptions {
  type: NotifType;
  title: string;
  body: string;
  reference_id?: string;
  reference_table?: string;
  metadata?: Record<string, unknown>;
}

async function createInAppNotification(opts: CreateNotifOptions): Promise<void> {
  const { error } = await supabase.from('notifications').insert({
    type: opts.type,
    title: opts.title,
    body: opts.body,
    reference_id: opts.reference_id ?? null,
    reference_table: opts.reference_table ?? null,
    metadata: opts.metadata ?? null,
    is_read: false,
  });
  if (error) throw error;
}

export async function notifyWarrantyExpiringSoon(
  warrantyId: string,
  warrantyTitle: string,
  daysLeft: number
): Promise<void> {
  await createInAppNotification({
    type: 'warranty_expiry',
    title: 'Garantie bientôt expirée',
    body: `La garantie « ${warrantyTitle} » expire dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}.`,
    reference_id: warrantyId,
    reference_table: 'warranties',
    metadata: { days_left: daysLeft },
  });
}

export async function notifyMaintenanceReminderDue(
  reminderId: string,
  reminderTitle: string,
  daysLeft: number
): Promise<void> {
  const body = daysLeft <= 0
    ? `L'entretien « ${reminderTitle} » est en retard.`
    : `L'entretien « ${reminderTitle} » est prévu dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}.`;
  await createInAppNotification({
    type: 'maintenance_reminder',
    title: 'Rappel d\'entretien',
    body,
    reference_id: reminderId,
    reference_table: 'maintenance_reminders',
    metadata: { days_left: daysLeft },
  });
}

export async function notifyLoyaltyPointsEarned(
  transactionId: string,
  points: number,
  ruleLabel: string
): Promise<void> {
  await createInAppNotification({
    type: 'loyalty_points_earned',
    title: 'Points MEETISAN gagnés',
    body: `+${points} pts — ${ruleLabel}`,
    reference_id: transactionId,
    reference_table: 'loyalty_transactions',
    metadata: { points },
  });
}

export async function notifyLoyaltyTierChange(
  newTier: string,
  newTierLabel: string
): Promise<void> {
  await createInAppNotification({
    type: 'loyalty_tier_change',
    title: 'Nouveau niveau atteint !',
    body: `Félicitations, vous êtes maintenant au niveau ${newTierLabel}.`,
    metadata: { tier: newTier },
  });
}

export async function notifyReferralValidated(
  referralId: string,
  earnedPoints: number
): Promise<void> {
  await createInAppNotification({
    type: 'referral_validated',
    title: 'Parrainage validé',
    body: `Votre parrainage a été validé. Vous gagnez ${earnedPoints} pts.`,
    reference_id: referralId,
    reference_table: 'referrals',
    metadata: { points: earnedPoints },
  });
}

// ── LOT 22 — Notifications commerciales M012 ─────────────────────────────────

export async function notifySubscriptionActivated(
  subscriptionId: string,
  planName: string
): Promise<void> {
  await createInAppNotification({
    type: 'subscription_activated' as NotifType,
    title: 'Abonnement activé',
    body: `Votre abonnement ${planName} est maintenant actif.`,
    reference_id: subscriptionId,
    reference_table: 'subscriptions',
    metadata: { plan_name: planName },
  });
}

export async function notifySubscriptionExpiringSoon(
  subscriptionId: string,
  planName: string,
  daysLeft: number
): Promise<void> {
  await createInAppNotification({
    type: 'subscription_expiring_soon' as NotifType,
    title: 'Abonnement bientôt expiré',
    body: `Votre abonnement ${planName} expire dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}.`,
    reference_id: subscriptionId,
    reference_table: 'subscriptions',
    metadata: { plan_name: planName, days_left: daysLeft },
  });
}

export async function notifySubscriptionExpired(
  subscriptionId: string,
  planName: string
): Promise<void> {
  await createInAppNotification({
    type: 'subscription_expired' as NotifType,
    title: 'Abonnement expiré',
    body: `Votre abonnement ${planName} a expiré. Renouvelez pour continuer.`,
    reference_id: subscriptionId,
    reference_table: 'subscriptions',
    metadata: { plan_name: planName },
  });
}

export async function notifyPaymentConfirmed(
  paymentId: string,
  amountXof: number
): Promise<void> {
  await createInAppNotification({
    type: 'payment_confirmed' as NotifType,
    title: 'Paiement confirmé',
    body: `Votre paiement de ${amountXof.toLocaleString('fr-FR')} FCFA a été confirmé.`,
    reference_id: paymentId,
    reference_table: 'payments',
    metadata: { amount_xof: amountXof },
  });
}

export async function notifyPaymentFailed(
  paymentId: string,
  reason?: string
): Promise<void> {
  await createInAppNotification({
    type: 'payment_failed' as NotifType,
    title: 'Paiement échoué',
    body: reason
      ? `Votre paiement a échoué : ${reason}.`
      : 'Votre paiement a échoué. Veuillez réessayer.',
    reference_id: paymentId,
    reference_table: 'payments',
    metadata: { reason: reason ?? null },
  });
}

export async function notifyBoostActivated(
  boostId: string,
  offerName: string
): Promise<void> {
  await createInAppNotification({
    type: 'boost_activated' as NotifType,
    title: 'Boost activé',
    body: `Votre ${offerName} est maintenant actif. Profitez de votre visibilité prioritaire !`,
    reference_id: boostId,
    reference_table: 'artisan_boosts',
    metadata: { offer_name: offerName },
  });
}

export async function notifyBoostExpired(
  boostId: string,
  offerName: string
): Promise<void> {
  await createInAppNotification({
    type: 'boost_expired' as NotifType,
    title: 'Boost expiré',
    body: `Votre ${offerName} a expiré. Renouvelez pour maintenir votre visibilité.`,
    reference_id: boostId,
    reference_table: 'artisan_boosts',
    metadata: { offer_name: offerName },
  });
}

export async function notifyCouponAvailable(
  couponCode: string,
  discountText: string
): Promise<void> {
  await createInAppNotification({
    type: 'coupon_available' as NotifType,
    title: 'Coupon disponible',
    body: `Utilisez le code ${couponCode} pour obtenir ${discountText}.`,
    metadata: { coupon_code: couponCode, discount_text: discountText },
  });
}
