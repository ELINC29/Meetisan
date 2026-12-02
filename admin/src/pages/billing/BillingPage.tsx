import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

interface FinancialStats {
  mrr_xof: number;
  arr_xof: number;
  active_subscriptions: number;
  pending_payments: number;
  failed_payments: number;
  pending_manual_payments: number;
  total_revenue_30d: number;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  status: string;
  billing_period: string;
  current_period_end: string;
  created_at: string;
  plan: { name: string; code: string; price_monthly_xof: number } | null;
}

interface PaymentRow {
  id: string;
  order_id: string;
  provider: string;
  amount_xof: number;
  status: string;
  initiated_at: string;
  internal_reference: string;
}

interface ManualPaymentRow {
  id: string;
  order_id: string;
  declared_by: string;
  amount_xof: number;
  status: string;
  reference: string | null;
  created_at: string;
}

interface LedgerRow {
  id: string;
  entry_type: string;
  direction: string;
  amount_xof: number;
  description: string;
  created_at: string;
}

type TabType = 'dashboard' | 'subscriptions' | 'payments' | 'manual' | 'ledger' | 'promotions';

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "neutral";

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  active: 'success', trialing: 'info', past_due: 'danger',
  grace_period: 'warning', expired: 'neutral', cancelled: 'neutral',
  pending: 'warning', succeeded: 'success', failed: 'danger',
  validated: 'success', rejected: 'danger', suspended: 'danger',
};

export function BillingPage() {
  const [tab, setTab] = useState<TabType>('dashboard');
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [manualPayments, setManualPayments] = useState<ManualPaymentRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    const [subsRes, paymentsRes, manualRes, ledgerRes] = await Promise.all([
      supabase.from('subscriptions').select('*, plan:commercial_plans(name, code, price_monthly_xof)').order('created_at', { ascending: false }).limit(50),
      supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('manual_payments').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('financial_ledger').select('*').order('created_at', { ascending: false }).limit(100),
    ]);

    const subs = (subsRes.data ?? []) as SubscriptionRow[];
    const pays = (paymentsRes.data ?? []) as PaymentRow[];
    const manual = (manualRes.data ?? []) as ManualPaymentRow[];
    const led = (ledgerRes.data ?? []) as LedgerRow[];

    setSubscriptions(subs);
    setPayments(pays);
    setManualPayments(manual);
    setLedger(led);

    // Compute stats
    const activeSubs = subs.filter(s => ['trialing', 'active', 'grace_period'].includes(s.status));
    let mrr = 0;
    activeSubs.forEach(s => {
      const p = s.plan;
      if (p && !p.code.startsWith('artisan_starter')) {
        mrr += s.billing_period === 'annual' ? Math.round(p.price_monthly_xof / 12) : p.price_monthly_xof;
      }
    });

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const recentRevenue = led
      .filter(l => l.direction === 'credit' && l.created_at >= thirtyDaysAgo)
      .reduce((s, l) => s + l.amount_xof, 0);

    setStats({
      mrr_xof: mrr,
      arr_xof: mrr * 12,
      active_subscriptions: activeSubs.length,
      pending_payments: pays.filter(p => p.status === 'pending').length,
      failed_payments: pays.filter(p => p.status === 'failed').length,
      pending_manual_payments: manual.filter(m => m.status === 'pending').length,
      total_revenue_30d: recentRevenue,
    });

    setLoading(false);
  }

  async function validateManualPayment(id: string) {
    await supabase.from('manual_payments').update({ status: 'validated', reviewed_at: new Date().toISOString() }).eq('id', id);
    await loadAll();
  }

  async function rejectManualPayment(id: string, reason: string) {
    await supabase.from('manual_payments').update({ status: 'rejected', rejection_reason: reason, reviewed_at: new Date().toISOString() }).eq('id', id);
    await loadAll();
  }

  const TABS: { key: TabType; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'subscriptions', label: 'Abonnements' },
    { key: 'payments', label: 'Paiements' },
    { key: 'manual', label: `Manuel (${stats?.pending_manual_payments ?? 0})` },
    { key: 'ledger', label: 'Registre' },
    { key: 'promotions', label: 'Promotions' },
  ];

  return (
    <AdminLayout title="Centre financier">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Centre financier</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-200">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? 'border-orange-600 text-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-400">Chargement…</div>
        ) : (
          <>
            {/* Dashboard */}
            {tab === 'dashboard' && stats && (
              <div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                  {[
                    { label: 'MRR', value: `${stats.mrr_xof.toLocaleString('fr-FR')} FCFA` },
                    { label: 'ARR estimé', value: `${stats.arr_xof.toLocaleString('fr-FR')} FCFA` },
                    { label: 'Abonnés actifs', value: stats.active_subscriptions.toString() },
                    { label: 'Revenus 30j', value: `${stats.total_revenue_30d.toLocaleString('fr-FR')} FCFA` },
                    { label: 'Paiements en attente', value: stats.pending_payments.toString() },
                    { label: 'Paiements échoués', value: stats.failed_payments.toString() },
                    { label: 'Validations manuelles', value: stats.pending_manual_payments.toString() },
                  ].map(kpi => (
                    <div key={kpi.label} className="bg-white rounded-lg p-4 shadow-sm border border-gray-100">
                      <div className="text-xs text-gray-500 mb-1">{kpi.label}</div>
                      <div className="text-xl font-bold text-gray-900">{kpi.value}</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400">
                  MRR calculé sur les abonnements actifs, trialing et en période de grâce.
                  Les revenus 30j proviennent du registre financier (écritures vérifiées).
                </p>
              </div>
            )}

            {/* Abonnements */}
            {tab === 'subscriptions' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-200">
                      <th className="pb-2 font-semibold text-gray-600">Plan</th>
                      <th className="pb-2 font-semibold text-gray-600">Statut</th>
                      <th className="pb-2 font-semibold text-gray-600">Facturation</th>
                      <th className="pb-2 font-semibold text-gray-600">Fin période</th>
                      <th className="pb-2 font-semibold text-gray-600">Créé</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map(s => (
                      <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="py-2">{s.plan?.name ?? '—'}</td>
                        <td className="py-2">
                          <Badge label={s.status} variant={STATUS_VARIANT[s.status] ?? 'neutral'} />
                        </td>
                        <td className="py-2 capitalize">{s.billing_period}</td>
                        <td className="py-2">{new Date(s.current_period_end).toLocaleDateString('fr-FR')}</td>
                        <td className="py-2 text-gray-400">{new Date(s.created_at).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Paiements */}
            {tab === 'payments' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-200">
                      <th className="pb-2 font-semibold text-gray-600">Référence</th>
                      <th className="pb-2 font-semibold text-gray-600">Fournisseur</th>
                      <th className="pb-2 font-semibold text-gray-600">Montant</th>
                      <th className="pb-2 font-semibold text-gray-600">Statut</th>
                      <th className="pb-2 font-semibold text-gray-600">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map(p => (
                      <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="py-2 font-mono text-xs">{p.internal_reference}</td>
                        <td className="py-2 capitalize">{p.provider}</td>
                        <td className="py-2">{p.amount_xof.toLocaleString('fr-FR')} FCFA</td>
                        <td className="py-2">
                          <Badge label={p.status} variant={STATUS_VARIANT[p.status] ?? 'neutral'} />
                        </td>
                        <td className="py-2 text-gray-400">{new Date(p.initiated_at).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Paiements manuels */}
            {tab === 'manual' && (
              <div className="space-y-3">
                {manualPayments.length === 0 && (
                  <p className="text-gray-400 text-center py-8">Aucun paiement manuel.</p>
                )}
                {manualPayments.map(m => (
                  <div key={m.id} className="bg-white rounded-lg p-4 shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold">{m.amount_xof.toLocaleString('fr-FR')} FCFA</div>
                        {m.reference && <div className="text-xs text-gray-500">Réf : {m.reference}</div>}
                        <div className="text-xs text-gray-400">{new Date(m.created_at).toLocaleString('fr-FR')}</div>
                      </div>
                      <Badge label={m.status} variant={STATUS_VARIANT[m.status] ?? 'neutral'} />
                    </div>
                    {m.status === 'pending' && (
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={() => validateManualPayment(m.id)}
                          className="px-3 py-1 bg-green-600 text-white text-xs rounded font-medium"
                        >
                          Valider
                        </button>
                        <button
                          onClick={() => {
                            const reason = window.prompt('Motif de refus :');
                            if (reason) rejectManualPayment(m.id, reason);
                          }}
                          className="px-3 py-1 bg-red-600 text-white text-xs rounded font-medium"
                        >
                          Refuser
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Registre financier */}
            {tab === 'ledger' && (
              <div>
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded p-3 mb-4">
                  Le registre financier est immuable. Les administrateurs ne peuvent pas supprimer d'écritures.
                  Les corrections se font par contre-écritures.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-gray-200">
                        <th className="pb-2 font-semibold text-gray-600">Type</th>
                        <th className="pb-2 font-semibold text-gray-600">Direction</th>
                        <th className="pb-2 font-semibold text-gray-600">Montant</th>
                        <th className="pb-2 font-semibold text-gray-600">Description</th>
                        <th className="pb-2 font-semibold text-gray-600">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.map(e => (
                        <tr key={e.id} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-2 text-xs">{e.entry_type.replace(/_/g, ' ')}</td>
                          <td className="py-2">
                            <span className={e.direction === 'credit' ? 'text-green-700' : 'text-red-600'}>
                              {e.direction === 'credit' ? '+ ' : '– '}{e.amount_xof.toLocaleString('fr-FR')} FCFA
                            </span>
                          </td>
                          <td className="py-2 font-medium">{e.amount_xof.toLocaleString('fr-FR')}</td>
                          <td className="py-2 text-xs text-gray-500 max-w-xs truncate">{e.description}</td>
                          <td className="py-2 text-gray-400 text-xs">{new Date(e.created_at).toLocaleString('fr-FR')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Promotions */}
            {tab === 'promotions' && (
              <PromotionsTab />
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}

function PromotionsTab() {
  const [coupons, setCoupons] = useState<Array<{
    id: string; code: string; discount_type: string; discount_value: number;
    current_uses: number; max_uses: number | null; status: string; valid_until: string | null;
  }>>([]);

  useEffect(() => {
    supabase.from('coupons').select('id,code,discount_type,discount_value,current_uses,max_uses,status,valid_until')
      .order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setCoupons((data as typeof coupons) ?? []));
  }, []);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b border-gray-200">
            <th className="pb-2 font-semibold text-gray-600">Code</th>
            <th className="pb-2 font-semibold text-gray-600">Remise</th>
            <th className="pb-2 font-semibold text-gray-600">Utilisations</th>
            <th className="pb-2 font-semibold text-gray-600">Statut</th>
            <th className="pb-2 font-semibold text-gray-600">Expire</th>
          </tr>
        </thead>
        <tbody>
          {coupons.map(c => (
            <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
              <td className="py-2 font-mono font-bold">{c.code}</td>
              <td className="py-2">
                {c.discount_type === 'fixed_xof'
                  ? `${c.discount_value.toLocaleString('fr-FR')} FCFA`
                  : `${c.discount_value}%`}
              </td>
              <td className="py-2">{c.current_uses} / {c.max_uses ?? '∞'}</td>
              <td className="py-2">
                <Badge label={c.status} variant={c.status === 'active' ? 'success' : 'neutral'} />
              </td>
              <td className="py-2 text-gray-400">
                {c.valid_until ? new Date(c.valid_until).toLocaleDateString('fr-FR') : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
