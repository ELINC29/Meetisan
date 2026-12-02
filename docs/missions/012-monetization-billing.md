# Mission 012 — Abonnements, monétisation, publicité et infrastructure financière

**Branche** : `feat/mission-012-monetization-billing`  
**Statut** : Terminée — en attente de validation  
**Date** : 2026-12-01

---

## Objectifs

Construire une infrastructure commerciale complète permettant à MEETISAN de générer des revenus récurrents et de gérer ses offres professionnelles.

---

## LOTs livrés

| LOT | Description | Fichiers principaux |
|-----|-------------|---------------------|
| 00 | Audit M011, vérification baseline 355 tests | — |
| 01 | Architecture commerciale | `supabase/migrations/20261201000020_billing_monetization.sql` |
| 02 | Plans artisans (STARTER/PRO/BUSINESS/ELITE) | Inclus migration 020 |
| 03 | Moteur d'entitlements | `check_entitlement()`, `get_active_subscription()` |
| 04 | Cycle de vie abonnements (8 états) | Tables + machine d'état |
| 05 | Page des offres commerciales | `app/(tabs)/plans.tsx` |
| 06 | Gestion abonnement | `app/(tabs)/subscription.tsx` |
| 07 | MEETISAN Business plans | Plans business_* dans migration 020 |
| 08 | Outils professionnels artisan | `app/(artisan)/pro-tools.tsx` |
| 09 | Architecture paiements | `src/lib/payments.ts` |
| 10 | Évaluation fournisseurs | `docs/billing/providers.md` |
| 11 | Vérification webhooks | Documenté dans `payments.ts` |
| 12 | Paiements manuels | Table `manual_payments` + lib |
| 13 | Registre financier | Table `financial_ledger` immuable |
| 14 | Boosts de visibilité | `supabase/migrations/20261201000021_boosts_ads_promotions.sql` + `src/lib/boosts.ts` |
| 15 | Publicité et campagnes | Tables `advertisers`, `ad_campaigns`, `ad_creatives` |
| 16 | Classement organique vs sponsorisé | Préservé, boosts identifiés |
| 17 | Promotions et coupons | Table `coupons` + `apply_coupon()` |
| 18 | Économie fidélité | Audit + lib `billing.ts` |
| 19 | Partenariats | Tables `partners`, `partner_offers` |
| 20 | Admin Center financier | `admin/src/pages/billing/BillingPage.tsx` |
| 21 | Analytics commerciaux | `src/lib/billing.ts` + `billingUtils.ts` |
| 22 | Notifications commerciales | Étendu dans `src/lib/notifications.ts` |
| 23 | Sécurité financière | RLS + RBAC + idempotence |
| 24 | Tests 60+ nouveaux (355 → 430) | `__tests__/mission012.test.ts` |
| 25 | Documentation + commit + PR | Ce fichier |

---

## Architecture base de données

### Migration 020 — Plans, abonnements, commandes, paiements
- `commercial_plans` — 8 plans (4 artisans + 4 business), prix en XOF
- `plan_features` — fonctionnalités par plan
- `subscriptions` — 8 états (pending→trialing→active→past_due→grace_period→expired→cancelled→suspended)
- `subscription_history` — journal immuable des changements
- `orders` — commandes avec total_xof généré (amount - discount)
- `payments` — paiements avec net_xof généré
- `payment_attempts` — tentatives de paiement
- `manual_payments` — paiements manuels avec workflow de validation admin
- `financial_ledger` — registre immuable (pas d'UPDATE/DELETE)

### Migration 021 — Boosts, publicité, promotions, partenaires
- `boost_offers` — 4 offres (flash 500F, weekend 1000F, hebdo 2000F, premium 5000F)
- `artisan_boosts` — boosts avec zone, catégorie, statistiques
- `advertisers`, `ad_campaigns`, `ad_creatives` — régie publicitaire
- `coupons` — promotions avec `apply_coupon()` serveur
- `coupon_usages` — anti-double utilisation (UNIQUE coupon_id+user_id+order_id)
- `partners`, `partner_offers` — partenariats commerciaux

### Fonctions SECURITY DEFINER
- `get_active_subscription(p_user_id)` — abonnement actif
- `check_entitlement(p_user_id, p_feature_code)` — droit avec fallback plan gratuit
- `record_ledger_entry(...)` — écriture immuable avec idempotence
- `apply_coupon(p_code, p_user_id, p_plan_id, p_amount_xof)` — validation côté serveur

---

## Plans tarifaires configurés

### Artisans
| Plan | Prix mensuel | Prix annuel | Essai |
|------|-------------|-------------|-------|
| STARTER | Gratuit | — | — |
| PRO | 5 000 FCFA | 50 000 FCFA | 7j |
| BUSINESS | 15 000 FCFA | 150 000 FCFA | 7j |
| ELITE | 25 000 FCFA | 250 000 FCFA | 7j |

### MEETISAN Business
| Plan | Prix mensuel | Prix annuel |
|------|-------------|-------------|
| Essential | 10 000 FCFA | 100 000 FCFA |
| Pro | 25 000 FCFA | 250 000 FCFA |
| Corporate | 50 000 FCFA | 500 000 FCFA |
| Enterprise | Sur devis (draft) | — |

> Tarifs indicatifs — à valider avant activation.

---

## Sécurité financière

- RLS PERMISSIVE sur toutes les tables — owner-only
- Registre financier immuable : pas d'UPDATE/DELETE pour les non-admins
- Les admins ne peuvent pas supprimer des transactions
- Idempotence : `UNIQUE idempotency_key` sur `financial_ledger`
- Anti-rejeu : vérification côté serveur uniquement
- Montants en XOF entiers (INTEGER, pas FLOAT)
- Contrainte `total_non_negative` sur commandes
- `percentage_max_100` sur coupons
- Budget campagne non dépassable (contrainte CHECK)
- Anti-auto-parrainage : hérité de M011

---

## Fournisseurs de paiement évalués

| Priorité | Fournisseur | Sandbox | Multi-canal |
|----------|-------------|---------|-------------|
| 1 ⭐ | CinetPay | ✅ | ✅ MTN/Moov/Orange/Wave/Carte |
| 2 | Wave Business | ✅ | Wave uniquement |
| 3 | PayDunya | ✅ | Orange/MTN/Wave/Carte |
| 4 | Orange Money | ⚠️ | Orange uniquement |

> Aucun compte marchand créé. Aucun paiement réel activé.

---

## Fonctionnalités désactivées / en attente

- Paiements réels : désactivés (boutons affichent un message "disponible après configuration")
- Récompenses financières fidélité : toujours désactivées (is_active=FALSE, hérité M011)
- Business Enterprise : statut `draft`
- Facturation automatique (renouvellement) : non implémentée (nécessite Edge Function + webhook)
- Activation de campagnes publicitaires : nécessite validation admin manuelle

---

## Tests

**Résultat** : 430 tests (baseline 355 + 75 nouveaux M012) — objectif ≥415 ✅

Suites de tests :
- Plans et tarifs (8 tests)
- Abonnements et états (12 tests)
- Coupons et promotions (10 tests)
- Boosts de visibilité (6 tests)
- Analytics commerciaux (8 tests)
- Sécurité financière (10 tests)
- Types et structures (6 tests)
- Non-régression M011 (2 tests)

---

## Contraintes respectées

- Pas de déploiement en production ✅
- Pas de merge avant validation ✅
- Pas de début de mission 013 ✅
- Récompenses financières toujours désactivées ✅
- Aucun paiement réel activé ✅
- Registre financier immuable ✅
- Montants calculés côté serveur ✅
- Pas d'invention de partenariats existants ✅

---

## Actions manuelles requises

1. Appliquer `20261201000020_billing_monetization.sql` en staging
2. Appliquer `20261201000021_boosts_ads_promotions.sql` en staging
3. Ouvrir un compte marchand CinetPay (après validation commerciale et juridique)
4. Configurer l'Edge Function Supabase pour les webhooks de paiement
5. Stocker les secrets API fournisseurs dans Supabase Vault
6. Valider les CGV et mentions légales avec un juriste
7. Vérifier les règles Apple/Google Play pour les abonnements numériques

---

## Validations juridiques nécessaires

- CGV incluant les conditions d'abonnement et de remboursement
- Politique de données personnelles (collecte paiement)
- Fiscalité sur les prestations de services en Côte d'Ivoire (TVA)
- Conformité BCEAO pour les paiements électroniques
- Règles Apple App Store : les abonnements numériques doivent passer par IAP
- Règles Google Play : idem pour services numériques
- Note : les services de mise en relation physique (artisans) peuvent utiliser des APIs externes

---

## État Git

- Branche : `feat/mission-012-monetization-billing`
- Base : `feat/mission-002-foundations`
