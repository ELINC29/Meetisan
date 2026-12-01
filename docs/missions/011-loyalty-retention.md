# Mission 011 — Fidélisation, rétention, maintenance préventive et programme de récompenses

**Branche** : `feat/mission-011-loyalty-retention`  
**Statut** : Terminée — en attente de validation

---

## Objectifs

Mettre en place un système complet de fidélisation client, de suivi du patrimoine immobilier/auto, de maintenance préventive, de notifications intelligentes et des fondations de MEETISAN Business.

---

## LOTs livrés

| LOT | Description | Fichiers principaux |
|-----|-------------|---------------------|
| 00 | Fondations BDD — foyers, véhicules, maintenance, garanties, dépenses | `supabase/migrations/20261201000018_loyalty_home_assets.sql` |
| 01-13 | Tables RLS, fonctions SECURITY DEFINER | Inclus dans migration 018 |
| 14 | Tables fidélité — niveaux, règles, comptes, transactions, parrainages, récompenses, organisations | `supabase/migrations/20261201000019_loyalty_rewards.sql` |
| 15 | Types TypeScript | `src/types/loyalty.ts`, `src/types/home.ts`, `src/types/vehicle.ts` |
| 16 | Écrans client — Foyers, Récompenses, Auto, Maintenance, Garanties, Budget | `app/(tabs)/home-manager.tsx`, `app/(tabs)/rewards.tsx`, `app/(tabs)/auto.tsx`, `app/(tabs)/maintenance.tsx`, `app/(tabs)/warranties.tsx`, `app/(tabs)/budget.tsx` |
| 17 | Libs — foyers, véhicules, maintenance, fidélité | `src/lib/homes.ts`, `src/lib/vehicles.ts`, `src/lib/maintenance.ts`, `src/lib/loyalty.ts` |
| 18 | Utilitaires purs | `src/lib/loyaltyUtils.ts`, `src/lib/maintenanceUtils.ts` |
| 19 | Écran fidélisation artisan | `app/(artisan)/loyalty.tsx` |
| 20 | MEETISAN Business (organisations) | `app/(tabs)/business.tsx` |
| 21 | Notifications intelligentes | Étendu dans `src/lib/notifications.ts` |
| 22 | Analytics et rétention | Étendu dans `src/lib/loyalty.ts` |
| 23 | Admin Center — Loyalty page | `admin/src/pages/loyalty/LoyaltyPage.tsx` |
| 24 | Tests — 63 nouveaux (baseline 292 → 355) | `__tests__/mission011.test.ts` |

---

## Architecture base de données

### Tables (migration 018 — foyers et actifs)
- `homes` — foyers avec RLS owner-only, contrainte unique primary active
- `home_equipment_categories` — 11 catégories seedées, lecture publique
- `home_equipments` — équipements liés aux foyers
- `vehicles` — véhicules avec suivi kilométrage
- `maintenance_reminders` — rappels avec source (user/artisan/system)
- `maintenance_logs` — carnet d'entretien avec distinction `meetisan` (vérifié) vs `manual` (déclaré)
- `warranties` — garanties avec accès artisan en lecture
- `home_expenses` — dépenses par type

### Tables (migration 019 — fidélité)
- `loyalty_tiers` — 4 niveaux : classic (0-499), silver (500-1499), gold (1500-4999), elite (5000+)
- `loyalty_rules` — 6 règles d'attribution seedées
- `loyalty_accounts` — compte fidélité avec `points_lifetime` (niveaux) et `points_balance` (dépenses)
- `loyalty_transactions` — `idempotency_key UNIQUE` anti-double attribution
- `referrals` — `CHECK (referrer_id <> referred_user_id)` anti-auto-parrainage
- `loyalty_rewards` — catalogue désactivé jusqu'à M012 (`is_active=FALSE`, `is_financial=FALSE`)
- `organizations` + `org_members` — fondations MEETISAN Business
- `retention_events` — événements de rétention pour analytics

### Fonctions SECURITY DEFINER
- `ensure_loyalty_account()` — idempotent
- `award_loyalty_points(p_idempotency_key, p_rule_code, ...)` — attribution sécurisée
- `get_loyalty_dashboard()` — dashboard complet
- `apply_referral_code(p_code)` — validation avec anti-auto-parrainage
- `get_home_summary(UUID)`, `get_budget_summary(INT, INT)` — lectures agrégées

---

## Sécurité

- RLS PERMISSIVE sur toutes les tables — owner-only par défaut
- Pas d'INSERT/UPDATE direct sur `loyalty_accounts` ou `loyalty_transactions` par les clients
- Récompenses financières désactivées (`is_active=FALSE`) jusqu'à M012
- Code de parrainage UNIQUE par compte
- Anti-auto-parrainage par contrainte CHECK en base
- Logs `meetisan` reliés à un `booking_id` vérifiable ; logs `manual` explicitement déclarés

---

## Tests

**Résultat** : 355 tests (baseline 292 + 63 nouveaux) — objectif ≥337 ✅

Couvrent :
- Types et invariants des niveaux de fidélité
- Structure des comptes et idempotence des transactions
- Règles de points et validité
- Parrainage et anti-auto-parrainage
- Récompenses désactivées par défaut
- Foyers et équipements
- Véhicules (types, kilométrage, archivage)
- Rappels de maintenance et sources
- Garanties et calcul d'expiration
- Organisations (Business)
- Invariants de sécurité

---

## Contraintes respectées

- Pas de déploiement en production
- Pas de merge avant validation
- Pas de début de mission 012
- Récompenses financières désactivées jusqu'à M012
- Pas de données fictives présentées comme réelles
- RLS non désactivé

---

## Actions manuelles requises

Appliquer les migrations en base de staging/production après validation :
1. `supabase/migrations/20261201000018_loyalty_home_assets.sql`
2. `supabase/migrations/20261201000019_loyalty_rewards.sql`
