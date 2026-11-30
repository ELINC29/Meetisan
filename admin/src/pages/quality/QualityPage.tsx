import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

interface ReviewRow {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  would_recommend: boolean;
  submitted_at: string;
  published_at: string | null;
  artisan_id: string;
  client_id: string;
  booking_id: string;
  rejection_reason: string | null;
}

interface ReportRow {
  id: string;
  review_id: string;
  reason: string;
  status: string;
  created_at: string;
  details: string | null;
}

interface QualityStats {
  total_reviews: number;
  published: number;
  pending: number;
  rejected: number;
  hidden: number;
  open_reports: number;
  avg_rating: number | null;
}

type Tab = 'moderation' | 'reports' | 'stats';

export function QualityPage() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('moderation');
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [stats, setStats] = useState<QualityStats>({
    total_reviews: 0, published: 0, pending: 0, rejected: 0, hidden: 0,
    open_reports: 0, avg_rating: null,
  });
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [
        { data: allReviews },
        { data: openReports },
      ] = await Promise.all([
        supabase
          .from("reviews")
          .select("*")
          .order("submitted_at", { ascending: false })
          .limit(100),
        supabase
          .from("review_reports")
          .select("*")
          .eq("status", "open")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      const rows = (allReviews ?? []) as ReviewRow[];
      setReviews(rows);
      setReports((openReports ?? []) as ReportRow[]);

      const published = rows.filter(r => r.status === 'published');
      const avgRating = published.length > 0
        ? published.reduce((s, r) => s + r.rating, 0) / published.length
        : null;

      setStats({
        total_reviews: rows.length,
        published:     published.length,
        pending:       rows.filter(r => r.status === 'pending_publish').length,
        rejected:      rows.filter(r => r.status === 'rejected').length,
        hidden:        rows.filter(r => r.status === 'hidden').length,
        open_reports:  (openReports ?? []).length,
        avg_rating:    avgRating,
      });
    } finally {
      setLoading(false);
    }
  };

  const moderateReview = async (id: string, action: 'approved' | 'rejected' | 'hidden') => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    setActionLoading(id);
    try {
      const newStatus = action === 'approved' ? 'published' : action === 'rejected' ? 'rejected' : 'hidden';

      await supabase
        .from("reviews")
        .update({
          status: newStatus,
          ...(newStatus === 'published' ? { published_at: new Date().toISOString() } : {}),
        })
        .eq("id", id);

      await supabase
        .from("review_moderation_history")
        .insert({
          review_id:        id,
          moderator_id:     session.user.id,
          action,
          previous_status:  reviews.find(r => r.id === id)?.status,
          new_status:       newStatus,
        });

      await load();
    } finally {
      setActionLoading(null);
    }
  };

  const resolveReport = async (id: string) => {
    setActionLoading(id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase
        .from("review_reports")
        .update({
          status:      'resolved',
          resolved_by: session?.user.id ?? null,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", id);
      await load();
    } finally {
      setActionLoading(null);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <AdminLayout
      title="Centre Qualité"
      breadcrumbs={[{ label: "Centre Qualité" }]}
    >
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Avis publiés"    value={stats.published}     color="green" />
        <StatCard label="En attente"      value={stats.pending}       color="yellow" />
        <StatCard label="Masqués"         value={stats.hidden}        color="orange" />
        <StatCard label="Signalements"    value={stats.open_reports}  color="red" />
      </div>

      {stats.avg_rating !== null && (
        <div className="bg-orange-50 border border-orange-200 rounded-2xl px-6 py-4 mb-6 flex items-center gap-4">
          <span className="text-3xl">⭐</span>
          <div>
            <p className="text-xs font-bold text-orange-700 uppercase">Note moyenne plateforme</p>
            <p className="text-2xl font-black text-orange-900">{stats.avg_rating.toFixed(2)} / 5</p>
            <p className="text-xs text-orange-600">{stats.published} avis publiés · {stats.total_reviews} total</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {(['moderation', 'reports', 'stats'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
              tab === t
                ? 'bg-orange-600 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            {t === 'moderation' ? 'Modération' : t === 'reports' ? `Signalements (${stats.open_reports})` : 'Statistiques'}
          </button>
        ))}
        <button
          onClick={load}
          className="ml-auto text-sm font-bold text-orange-600 hover:text-orange-700 px-3"
        >
          Rafraîchir
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="text-stone-400 font-semibold">Chargement...</div>
        </div>
      ) : tab === 'moderation' ? (
        <ModerationTab
          reviews={reviews}
          actionLoading={actionLoading}
          onModerate={moderateReview}
        />
      ) : tab === 'reports' ? (
        <ReportsTab
          reports={reports}
          actionLoading={actionLoading}
          onResolve={resolveReport}
        />
      ) : (
        <StatsTab stats={stats} reviews={reviews} />
      )}
    </AdminLayout>
  );
}

function ModerationTab({ reviews, actionLoading, onModerate }: {
  reviews: ReviewRow[];
  actionLoading: string | null;
  onModerate: (id: string, action: 'approved' | 'rejected' | 'hidden') => void;
}) {
  const pending = reviews.filter(r => r.status === 'pending_publish');
  const hidden  = reviews.filter(r => r.status === 'hidden');
  const all     = reviews;

  return (
    <div className="space-y-4">
      {pending.length === 0 && hidden.length === 0 ? (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-10 text-center">
          <p className="text-4xl mb-3">✅</p>
          <p className="text-green-800 font-bold">Aucun avis en attente de modération</p>
        </div>
      ) : (
        [...pending, ...hidden].map(r => (
          <ReviewModerationCard
            key={r.id}
            review={r}
            loading={actionLoading === r.id}
            onModerate={onModerate}
          />
        ))
      )}

      {all.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-bold text-stone-600 py-2">
            Tous les avis ({all.length})
          </summary>
          <div className="mt-3 space-y-3">
            {all.map(r => (
              <ReviewModerationCard
                key={r.id}
                review={r}
                loading={actionLoading === r.id}
                onModerate={onModerate}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function ReviewModerationCard({ review, loading, onModerate }: {
  review: ReviewRow;
  loading: boolean;
  onModerate: (id: string, action: 'approved' | 'rejected' | 'hidden') => void;
}) {
  const statusVariant: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
    published:       'success',
    pending_publish: 'warning',
    rejected:        'danger',
    hidden:          'neutral',
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Badge
              variant={statusVariant[review.status] ?? 'neutral'}
              label={review.status === 'pending_publish' ? 'En attente' :
                     review.status === 'published' ? 'Publié' :
                     review.status === 'rejected' ? 'Rejeté' : 'Masqué'}
            />
            <span className="text-orange-600 font-black">
              {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
            </span>
            <span className="text-xs text-stone-400">
              {new Date(review.submitted_at).toLocaleDateString('fr-FR')}
            </span>
            <span className="text-xs text-stone-400">
              {review.would_recommend ? '👍 Recommande' : '👎 Ne recommande pas'}
            </span>
          </div>
          {review.title && (
            <p className="font-bold text-stone-800 mb-1">{review.title}</p>
          )}
          {review.body && (
            <p className="text-sm text-stone-600 line-clamp-3">{review.body}</p>
          )}
          <p className="text-xs text-stone-400 mt-2 font-mono truncate">
            ID: {review.id}
          </p>
        </div>

        <div className="flex flex-col gap-2 shrink-0">
          {review.status !== 'published' && (
            <button
              onClick={() => onModerate(review.id, 'approved')}
              disabled={loading}
              className="px-3 py-1.5 text-xs font-bold bg-green-100 text-green-700 rounded-lg hover:bg-green-200 disabled:opacity-50"
            >
              ✅ Publier
            </button>
          )}
          {review.status !== 'hidden' && (
            <button
              onClick={() => onModerate(review.id, 'hidden')}
              disabled={loading}
              className="px-3 py-1.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 disabled:opacity-50"
            >
              🙈 Masquer
            </button>
          )}
          {review.status !== 'rejected' && (
            <button
              onClick={() => onModerate(review.id, 'rejected')}
              disabled={loading}
              className="px-3 py-1.5 text-xs font-bold bg-red-100 text-red-700 rounded-lg hover:bg-red-200 disabled:opacity-50"
            >
              ❌ Rejeter
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportsTab({ reports, actionLoading, onResolve }: {
  reports: ReportRow[];
  actionLoading: string | null;
  onResolve: (id: string) => void;
}) {
  if (reports.length === 0) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-2xl p-10 text-center">
        <p className="text-4xl mb-3">✅</p>
        <p className="text-green-800 font-bold">Aucun signalement ouvert</p>
      </div>
    );
  }

  const reasonLabels: Record<string, string> = {
    fake:          'Avis faux',
    inappropriate: 'Contenu inapproprié',
    spam:          'Spam',
    harassment:    'Harcèlement',
    other:         'Autre',
  };

  return (
    <div className="space-y-3">
      {reports.map(report => (
        <div key={report.id} className="bg-white border border-stone-200 rounded-2xl p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="danger" label={reasonLabels[report.reason] ?? report.reason} />
                <span className="text-xs text-stone-400">
                  {new Date(report.created_at).toLocaleDateString('fr-FR')}
                </span>
              </div>
              {report.details && (
                <p className="text-sm text-stone-600">{report.details}</p>
              )}
              <p className="text-xs text-stone-400 mt-2 font-mono">
                Avis: {report.review_id}
              </p>
            </div>
            <button
              onClick={() => onResolve(report.id)}
              disabled={actionLoading === report.id}
              className="px-3 py-1.5 text-xs font-bold bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 disabled:opacity-50 shrink-0"
            >
              Résoudre
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatsTab({ stats, reviews }: { stats: QualityStats; reviews: ReviewRow[] }) {
  const ratingDist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.filter(r => r.status === 'published').forEach(r => {
    ratingDist[r.rating] = (ratingDist[r.rating] ?? 0) + 1;
  });
  const max = Math.max(...Object.values(ratingDist), 1);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 rounded-2xl p-6">
        <h3 className="font-black text-stone-800 mb-4">Distribution des notes</h3>
        {[5,4,3,2,1].map(n => (
          <div key={n} className="flex items-center gap-3 mb-3">
            <span className="text-sm font-bold text-stone-600 w-6">{n}★</span>
            <div className="flex-1 bg-stone-100 rounded-full h-4 overflow-hidden">
              <div
                className="h-4 bg-orange-400 rounded-full transition-all"
                style={{ width: `${(ratingDist[n] / max) * 100}%` }}
              />
            </div>
            <span className="text-sm font-bold text-stone-600 w-8 text-right">
              {ratingDist[n]}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Total avis"     value={stats.total_reviews} />
        <StatCard label="Publiés"        value={stats.published}     color="green" />
        <StatCard label="En attente"     value={stats.pending}       color="yellow" />
        <StatCard label="Rejetés"        value={stats.rejected}      color="red" />
        <StatCard label="Masqués"        value={stats.hidden}        color="orange" />
        <StatCard label="Signalements"   value={stats.open_reports}  color="red" />
      </div>
    </div>
  );
}

function StatCard({
  label, value, color = 'default',
}: {
  label: string;
  value: number;
  color?: 'green' | 'yellow' | 'orange' | 'red' | 'default';
}) {
  const colorMap: Record<string, string> = {
    green:   'bg-green-50 border-green-200 text-green-700',
    yellow:  'bg-yellow-50 border-yellow-200 text-yellow-700',
    orange:  'bg-orange-50 border-orange-200 text-orange-700',
    red:     'bg-red-50 border-red-200 text-red-700',
    default: 'bg-white border-stone-200 text-stone-700',
  };
  const valColor: Record<string, string> = {
    green:   'text-green-800',
    yellow:  'text-yellow-800',
    orange:  'text-orange-800',
    red:     'text-red-800',
    default: 'text-stone-800',
  };

  return (
    <div className={`rounded-2xl p-4 border ${colorMap[color]}`}>
      <p className="text-xs font-bold uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-black mt-1 ${valColor[color]}`}>
        {value.toLocaleString('fr-FR')}
      </p>
    </div>
  );
}
