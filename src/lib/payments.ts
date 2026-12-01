// Lib paiements — abstraction fournisseur indépendante
// Mission 012 — MEETISAN Monétisation

import { supabase } from './supabase';
import type { Order, Payment, PaymentProvider, PaymentStatus, ManualPayment } from '../types/billing';

export interface CreateOrderParams {
  userId: string;
  orgId?: string;
  orderType: Order['order_type'];
  planId?: string;
  billingPeriod?: Order['billing_period'];
  amountXof: number;
  discountXof?: number;
  couponId?: string;
  metadata?: Record<string, unknown>;
}

export interface InitiatePaymentParams {
  orderId: string;
  provider: PaymentProvider;
  method: Payment['method'];
  amountXof: number;
  expiresInMinutes?: number;
  metadata?: Record<string, unknown>;
}

export interface PaymentVerificationResult {
  valid: boolean;
  status: PaymentStatus;
  reason?: string;
}

// ── Génération de référence interne unique ───────────────────────────────────

function generateReference(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

// ── Création de commande ─────────────────────────────────────────────────────

export async function createOrder(params: CreateOrderParams): Promise<{ data: Order | null; error: string | null }> {
  const reference = generateReference('ORD');
  const discountXof = params.discountXof ?? 0;

  if (discountXof > params.amountXof) {
    return { data: null, error: 'discount_exceeds_amount' };
  }

  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: params.userId,
      org_id: params.orgId ?? null,
      order_type: params.orderType,
      plan_id: params.planId ?? null,
      billing_period: params.billingPeriod ?? null,
      reference,
      amount_xof: params.amountXof,
      discount_xof: discountXof,
      coupon_id: params.couponId ?? null,
      status: 'pending',
      metadata: params.metadata ?? {},
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Order, error: null };
}

// ── Initiation d'un paiement ─────────────────────────────────────────────────

export async function initiatePayment(params: InitiatePaymentParams): Promise<{ data: Payment | null; error: string | null }> {
  const internalReference = generateReference('PAY');
  const expiresAt = params.expiresInMinutes
    ? new Date(Date.now() + params.expiresInMinutes * 60 * 1000).toISOString()
    : null;

  const { data, error } = await supabase
    .from('payments')
    .insert({
      order_id: params.orderId,
      provider: params.provider,
      method: params.method,
      internal_reference: internalReference,
      amount_xof: params.amountXof,
      fee_xof: 0,
      currency: 'XOF',
      status: 'initiated',
      expires_at: expiresAt,
      metadata: params.metadata ?? {},
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Payment, error: null };
}

// ── Vérification d'un paiement (serveur uniquement) ──────────────────────────
// IMPORTANT: Never trust client-side success redirects.
// Payment confirmation MUST come from webhook or server-side verification.

export async function getPaymentByReference(internalRef: string): Promise<{ data: Payment | null; error: string | null }> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, order:orders(*)')
    .eq('internal_reference', internalRef)
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Payment, error: null };
}

export async function getOrderPayments(orderId: string): Promise<{ data: Payment[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as Payment[], error: null };
}

// ── Paiement manuel ──────────────────────────────────────────────────────────

export async function declareManualPayment(
  orderId: string,
  declaredBy: string,
  amountXof: number,
  reference?: string,
  receiptUrl?: string,
): Promise<{ data: ManualPayment | null; error: string | null }> {
  const { data, error } = await supabase
    .from('manual_payments')
    .insert({
      order_id: orderId,
      declared_by: declaredBy,
      reference: reference ?? null,
      amount_xof: amountXof,
      receipt_url: receiptUrl ?? null,
      status: 'pending',
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as ManualPayment, error: null };
}

export async function getMyManualPayments(userId: string): Promise<{ data: ManualPayment[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('manual_payments')
    .select('*')
    .eq('declared_by', userId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as ManualPayment[], error: null };
}

// ── Validation de signature webhook (utilitaire) ─────────────────────────────
// CinetPay signature: HMAC-SHA256 of payload with API secret
// Wave: HMAC-SHA256 header verification
// PayDunya: Hash verification per their docs
// Actual verification is done in Edge Functions (server-side only)

export interface WebhookVerificationConfig {
  provider: PaymentProvider;
  secret: string;
  payload: string;
  signature: string;
}

// This function documents the expected webhook verification approach.
// MUST be called only from Edge Functions, never from client code.
export function getWebhookVerificationNote(provider: PaymentProvider): string {
  const notes: Record<PaymentProvider, string> = {
    cinetpay: 'CinetPay: verify HMAC-SHA256 of cpm_site_id+cpm_trans_id+cpm_trans_date+cpm_amount+cpm_currency+signature',
    wave: 'Wave Business: verify X-Wave-Signature header using HMAC-SHA256',
    orange_money: 'Orange Money CI: verify notifyToken in webhook payload',
    paydunya: 'PayDunya: verify hash field in payload',
    manual: 'Manual payments: verified by admin review only',
    other: 'Other: implement provider-specific verification',
  };
  return notes[provider] ?? 'Unknown provider';
}

// ── Réconciliation ───────────────────────────────────────────────────────────

export async function getPaymentStats(): Promise<{
  data: {
    total_succeeded_xof: number;
    total_pending_xof: number;
    total_failed_count: number;
    by_provider: Record<string, number>;
  } | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('payments')
    .select('status, amount_xof, provider');

  if (error) return { data: null, error: error.message };

  const payments = data as Array<{ status: string; amount_xof: number; provider: string }>;
  const succeeded = payments.filter(p => p.status === 'succeeded');
  const pending = payments.filter(p => p.status === 'pending');
  const failed = payments.filter(p => p.status === 'failed');
  const byProvider: Record<string, number> = {};
  succeeded.forEach(p => { byProvider[p.provider] = (byProvider[p.provider] ?? 0) + p.amount_xof; });

  return {
    data: {
      total_succeeded_xof: succeeded.reduce((s, p) => s + p.amount_xof, 0),
      total_pending_xof: pending.reduce((s, p) => s + p.amount_xof, 0),
      total_failed_count: failed.length,
      by_provider: byProvider,
    },
    error: null,
  };
}
