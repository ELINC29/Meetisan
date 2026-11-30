# Mission 010 — Avis, réputation, qualité et confiance

**Branche** : `feat/mission-010-trust-reputation`  
**Statut** : En cours  
**Baseline** : 282 tests · 0 erreur TypeScript

---

## Objectif

Implémenter le système complet de confiance de la plateforme MEETISAN : avis vérifiés, moteur de réputation Bayésien, badges professionnels, tableau de bord artisan, réponses aux avis, détection d'abus, modération admin, après-vente, et notifications du cycle de vie.

---

## Livrables

### Base de données (migrations)

| Migration | Fichier | Contenu |
|-----------|---------|---------|
| 016 | `20261130000016_reviews.sql` | Patch trigger réputation · colonnes artisans · tables avis · RPC · RLS |
| 017 | `20261130000017_reputation_badges.sql` | Badges · réputation Bayésienne · snapshots · RPC publics |

**Patch sécurité (migration 016) :** `protect_artisan_readonly_fields` accepte désormais le flag de session `app.reputation_update = 'true'` pour autoriser les fonctions SECURITY DEFINER à mettre à jour `rating_avg`, `jobs_count`, `badge`, `reviews_count`, `recommendation_rate`, `completion_rate`.

**Tables créées :**
- `reviews` — avis vérifiés clients → artisans, liés à une réservation terminée
- `review_criteria` — critères détaillés (qualité, ponctualité, communication, rapport Q/P)
- `review_responses` — réponse professionnelle de l'artisan (1 par avis)
- `review_reports` — signalements d'abus (auto-masquage à 3 signalements ouverts)
- `review_moderation_history` — historique des actions de modération
- `artisan_feedback` — feedback privé artisan → client (jamais public)
- `after_sales_requests` — demandes SAV post-intervention
- `badge_definitions` — 9 badges configurables par l'admin
- `artisan_badges` — badges attribués aux artisans
- `reputation_snapshots` — historique quotidien des métriques

**Colonnes ajoutées à `artisans` :**
- `reviews_count` (INTEGER, default 0)
- `recommendation_rate` (INTEGER 0-100, default 0)
- `response_time_hours` (NUMERIC)
- `completion_rate` (INTEGER 0-100, default 0)

### Fonctions RPC

| Fonction | Rôle | Accès |
|----------|------|-------|
| `check_review_eligibility(booking_id, client_id)` | Vérifie l'éligibilité avant soumission | authenticated |
| `submit_review(...)` | Crée l'avis + critères + notification artisan | authenticated |
| `publish_pending_reviews()` | Auto-publication 48h (pg_cron) | service_role |
| `submit_artisan_feedback(...)` | Feedback privé artisan → client | authenticated |
| `respond_to_review(review_id, body)` | Réponse professionnelle | authenticated |
| `report_review(review_id, reason, details)` | Signalement d'abus | authenticated |
| `calculate_artisan_reputation(artisan_id)` | Moteur Bayésien, maj artisans | service_role |
| `award_artisan_badges(artisan_id)` | Évalue et attribue les 9 badges | service_role |
| `get_artisan_public_profile(artisan_id)` | Profil enrichi public | authenticated, anon |
| `get_artisan_reviews_dashboard()` | Dashboard avis artisan connecté | authenticated |

### Moteur de réputation Bayésien

**Formule :** `(C × m + Σ notes) / (C + n)`
- `C = 10` (paramètre de confiance, 10 avis)
- `m` = moyenne globale de la plateforme
- `n` = nombre d'avis de l'artisan
- `Σ notes` = somme des notes de l'artisan

Avantage : un artisan avec 2 avis de 5★ n'est pas injustement placé devant un artisan avec 50 avis de 4,8★. La confiance monte avec le volume.

### Les 9 badges professionnels

| Badge | Code | Critère | Catégorie |
|-------|------|---------|-----------|
| Identité vérifiée | `identity_verified` | Documents validés | Identité |
| Nouveau talent | `new_talent` | Inscrit < 90 jours, < 20 missions | Expérience |
| Artisan expérimenté | `experienced_artisan` | ≥ 20 missions | Expérience |
| Artisan confirmé | `confirmed_artisan` | ≥ 50 missions, note ≥ 4,2 | Expérience |
| Excellence | `excellence` | ≥ 100 missions, note ≥ 4,5, recommandation ≥ 90 % | Qualité |
| Expert MEETISAN | `meetisan_expert` | ≥ 200 missions, note ≥ 4,7 | Qualité |
| Ponctualité | `punctuality` | Score ponctualité ≥ 4,5 / 5 | Fiabilité |
| Réactivité | `reactivity` | Temps de réponse moyen ≤ 2h | Fiabilité |
| Recommandé | `recommended` | ≥ 10 avis, recommandation ≥ 95 % | Qualité |

### Bibliothèques TypeScript

| Fichier | Rôle |
|---------|------|
| `src/types/reviews.ts` | Types Review, Badge, Reputation, AfterSales + libellés |
| `src/lib/reviews.ts` | CRUD avis, profil enrichi, dashboard, SAV, helpers d'affichage |

### Écrans mobiles

| Route | Écran |
|-------|-------|
| `app/review/[bookingId].tsx` | Formulaire de soumission d'avis (note globale + critères + recommandation) |
| `app/(artisan)/my-reviews.tsx` | Dashboard avis artisan : métriques, critères, badges, liste avis + réponses |
| `app/artisan/[id].tsx` | Enrichi : badges, métriques de réputation, avis récents |

### Admin Center

| Fichier | Rôle | Route |
|---------|------|-------|
| `admin/src/pages/quality/QualityPage.tsx` | Centre Qualité : modération, signalements, statistiques | `/quality` |

Permission requise : `reports.manage`

---

## Architecture de sécurité

- **RLS PERMISSIVE** sur toutes les tables — pas de données croisées
- **Avis auto-masqués** après 3 signalements ouverts (trigger DB)
- **Publication différée 48h** — `submit_review` crée en `pending_publish`, `publish_pending_reviews()` publie après 48h
- **Pas d'auto-avis** — `check_review_eligibility` vérifie que le client est l'auteur de la réservation, pas l'artisan
- **Feedback artisan privé** — table `artisan_feedback` sans politique SELECT publique
- **Bypass trigger réputation** — via `set_config('app.reputation_update', 'true', true)` dans les fonctions SECURITY DEFINER uniquement
- **rating_avg, jobs_count, badge** — toujours calculés automatiquement, jamais modifiables par les utilisateurs

---

## Tests

**Suite** : `__tests__/mission010.test.ts` — 48 tests

| Groupe | Tests |
|--------|-------|
| Types Review (5 statuts) | 5 |
| Types ReviewCriteria (4 critères) | 4 |
| Types Badges (4 catégories) | 4 |
| Types Réputation | 4 |
| Helpers d'affichage | 9 |
| Moteur Bayésien (formule) | 5 |
| Critères d'attribution badges | 5 |
| Logique éligibilité avis | 7 |
| Types Après-vente | 3 |
| Types Signalement d'avis | 2 |
| Sécurité et contraintes métier | 6 |
| Libellés et constantes | 4 |

---

## Actions manuelles requises

1. Appliquer les migrations 016 et 017 sur Supabase
2. Vérifier que le trigger `trg_reputation_update` est actif sur la table `reviews`
3. (Optionnel) Configurer pg_cron pour `publish_pending_reviews()` toutes les heures :
   ```sql
   SELECT cron.schedule('publish-reviews', '0 * * * *', 'SELECT public.publish_pending_reviews()');
   ```
4. (Optionnel) Configurer pg_cron pour recalcul quotidien des réputations

---

## Contraintes respectées

- Aucun faux avis, fausse note ou fausse distinction présentée comme réelle
- Aucun service payant activé
- service_role jamais intégré dans l'application mobile
- RLS non désactivée
- Aucune migration appliquée en production sans autorisation
- Données test distinctes des données de production
