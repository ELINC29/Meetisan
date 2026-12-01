import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

interface LoyaltyStats {
  total_accounts: number;
  accounts_by_tier: Record<string, number>;
  total_points_in_circulation: number;
  total_referrals: number;
  referrals_qualified: number;
  total_transactions_today: number;
}

interface AccountRow {
  id: string;
  user_id: string;
  referral_code: string;
  tier_code: string;
  points_balance: number;
  points_lifetime: number;
  created_at: string;
}

interface RuleRow {
  id: string;
  code: string;
  label: string;
  points: number;
  event_type: string;
  is_active: boolean;
}

const TIER_COLORS: Record<string, string> = {
  classic: '#78716C',
  silver: '#94A3B8',
  gold: '#D97706',
  elite: '#7C3AED',
};

export default function LoyaltyPage() {
  const [stats, setStats] = useState<LoyaltyStats | null>(null);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'accounts' | 'rules'>('overview');

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    const [statsRes, accountsRes, rulesRes] = await Promise.all([
      loadStats(),
      supabase
        .from('loyalty_accounts')
        .select('*')
        .order('points_lifetime', { ascending: false })
        .limit(50),
      supabase
        .from('loyalty_rules')
        .select('*')
        .order('points', { ascending: false }),
    ]);

    if (statsRes) setStats(statsRes);
    if (!accountsRes.error) setAccounts(accountsRes.data as AccountRow[]);
    if (!rulesRes.error) setRules(rulesRes.data as RuleRow[]);
    setLoading(false);
  }

  async function loadStats(): Promise<LoyaltyStats | null> {
    const [accountsCount, tierBreakdown, txToday, referralsCount] = await Promise.all([
      supabase.from('loyalty_accounts').select('id', { count: 'exact', head: true }),
      supabase.from('loyalty_accounts').select('tier_code'),
      supabase
        .from('loyalty_transactions')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', new Date().toISOString().slice(0, 10)),
      supabase.from('referrals').select('id, status'),
    ]);

    const totalPoints = accounts.reduce((s, a) => s + a.points_balance, 0);
    const tierCounts: Record<string, number> = {};
    (tierBreakdown.data ?? []).forEach((r) => {
      tierCounts[r.tier_code] = (tierCounts[r.tier_code] ?? 0) + 1;
    });

    return {
      total_accounts: accountsCount.count ?? 0,
      accounts_by_tier: tierCounts,
      total_points_in_circulation: totalPoints,
      total_referrals: referralsCount.data?.length ?? 0,
      referrals_qualified: referralsCount.data?.filter((r) => r.status === 'qualified').length ?? 0,
      total_transactions_today: txToday.count ?? 0,
    };
  }

  async function toggleRule(id: string, currentActive: boolean) {
    await supabase
      .from('loyalty_rules')
      .update({ is_active: !currentActive })
      .eq('id', id);
    await loadAll();
  }

  if (loading) {
    return (
      <AdminLayout title="MEETISAN Rewards">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="MEETISAN Rewards">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">MEETISAN Rewards</h1>
            <p className="text-sm text-gray-500 mt-1">Fidélisation, niveaux, points et parrainage</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-gray-200">
          {(['overview', 'accounts', 'rules'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-semibold capitalize border-b-2 -mb-px transition-colors ${
                activeTab === tab
                  ? 'border-orange-600 text-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              {tab === 'overview' ? 'Vue d\'ensemble' : tab === 'accounts' ? 'Comptes' : 'Règles'}
            </button>
          ))}
        </div>

        {/* Overview */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Comptes actifs', value: stats.total_accounts },
                { label: 'Points en circulation', value: stats.total_points_in_circulation.toLocaleString('fr-FR') },
                { label: 'Parrainages', value: stats.total_referrals },
                { label: 'Transactions aujourd\'hui', value: stats.total_transactions_today },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">{kpi.label}</div>
                  <div className="text-2xl font-bold text-gray-900">{kpi.value}</div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">Répartition par niveau</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {['classic','silver','gold','elite'].map((tier) => (
                  <div key={tier} className="text-center p-3 rounded-lg bg-gray-50">
                    <div className="text-lg font-bold" style={{ color: TIER_COLORS[tier] }}>
                      {stats.accounts_by_tier[tier] ?? 0}
                    </div>
                    <div className="text-xs text-gray-500 capitalize mt-1">{tier}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Accounts */}
        {activeTab === 'accounts' && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Code parrainage</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Niveau</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Solde</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Lifetime</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Membre depuis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {accounts.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-semibold text-orange-600">{a.referral_code}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold capitalize"
                        style={{ backgroundColor: TIER_COLORS[a.tier_code] + '20', color: TIER_COLORS[a.tier_code] }}>
                        {a.tier_code}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{a.points_balance.toLocaleString('fr-FR')}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{a.points_lifetime.toLocaleString('fr-FR')}</td>
                    <td className="px-4 py-3 text-gray-500">{new Date(a.created_at).toLocaleDateString('fr-FR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Rules */}
        {activeTab === 'rules' && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Règle</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Points</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Événement</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rules.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{r.label}</td>
                    <td className="px-4 py-3 text-right font-bold text-orange-600">+{r.points}</td>
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{r.event_type}</td>
                    <td className="px-4 py-3">
                      <Badge label={r.is_active ? 'Active' : 'Inactive'} variant={r.is_active ? 'success' : 'default'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleRule(r.id, r.is_active)}
                        className="text-xs font-semibold text-gray-500 hover:text-gray-900 px-2 py-1 rounded border border-gray-200 hover:border-gray-400 transition-colors"
                      >
                        {r.is_active ? 'Désactiver' : 'Activer'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
