# Mission 008 — Réservations, devis, interventions et suivi des prestations

**Branche :** `feat/mission-008-booking-interventions`  
**Statut :** Consolidée (008-A) — En attente de validation finale  
**Date :** 30/11/2026  

---

## Périmètre

Mission 008 implémente le cycle de vie complet d'une réservation MEETISAN :
création → devis → intervention → paiement déclaré → clôture.

---

## LOTs livrés

| LOT | Description | Statut |
|-----|-------------|--------|
| 00 | Préparation de branche | ✅ |
| 01 | Architecture BDD — 15 statuts, types énumérés | ✅ |
| 02 | Machine à états — trigger SQL + miroir TypeScript | ✅ |
| 03 | Création de réservation client (3 modes) | ✅ |
| 04 | Idempotency key — anti-doublon | ✅ |
| 05 | Calendrier artisan — horaires + indisponibilités | ✅ |
| 06 | Centre des demandes artisan (7 sections) | ✅ |
| 07 | Générateur de devis artisan (lignes FCFA) | ✅ |
| 08 | Vue devis client (accepter/refuser) | ✅ |
| 09 | Fiche de réservation 360° (rôle dynamique) | ✅ |
| 10 | Codes de confirmation bilatéraux (6 chiffres, 30 min) | ✅ |
| 11 | Photos d'intervention privées (bucket meetisan-docs) | ✅ |
| 12 | Avenants et modifications en cours d'intervention | ✅ |
| 13 | Annulations tracées | ✅ |
| 14 | Déclarations de règlement (non vérifiées par MEETISAN) | ✅ |
| 15 | Page documents mobile (récapitulatifs + historique) | ✅ |
| 16 | Admin Center — liste réservations + fiche 360° | ✅ |
| 17 | Migration SQL de sécurité (indexes, anti-spam, audit) | ✅ |
| 18 | 42 tests automatisés (objectif : 36+) | ✅ |
| 19 | Documentation | ✅ |
| **008-A** | **Consolidation : TypeScript 0 erreur, Expo Doctor, audit migrations, correctifs sécurité, 190 tests** | ✅ |

---

## Architecture des données

### Tables créées

- `booking_status_history` — historique de toutes les transitions d'état
- `artisan_schedules` — horaires hebdomadaires par jour
- `artisan_unavailability` — périodes d'indisponibilité
- `quotes` — devis avec référence unique DEV-YYYY-NNNNNN
- `quote_items` — lignes de devis (labor/material/travel/other)
- `interventions` — suivi en temps réel de l'intervention
- `intervention_photos` — photos privées de l'intervention
- `booking_amendments` — avenants proposés en cours d'intervention
- `booking_cancellations` — annulations tracées avec motif
- `payment_declarations` — règlements déclarés (≠ vérifiés)

### Colonnes ajoutées à `bookings`

15 nouveaux statuts, `idempotency_key UUID UNIQUE`, `booking_type`, `urgency_level`, `commune`, `quartier_intervention`, et les horodatages de chaque étape clé.

---

## Machine à états (15 statuts)

```
draft → pending → accepted → scheduled → on_the_way → arrived → in_progress
                           ↘ quote_pending → quote_sent → quote_accepted → scheduled
in_progress → completion_pending → completed → closed
           → disputed → (admin) → completed | cancelled → closed
```

La machine est dupliquée côté serveur (trigger PostgreSQL `validate_booking_transition`) et côté client (`src/lib/stateMachine.ts`) pour une défense en profondeur.

---

## Codes de confirmation bilatéraux

- Générés côté serveur via RPC `generate_intervention_code`
- 6 chiffres aléatoires, TTL 30 minutes
- Maximum 3 tentatives (invalidation automatique au 3ème échec)
- Code invalidé (mis à NULL) après utilisation correcte
- Artisan génère le code, client valide → double confirmation obligatoire

---

## Sécurité

- **RLS PERMISSIVE** sur toutes les nouvelles tables — jamais désactivé
- **Photos** : bucket privé `meetisan-docs`, accès uniquement via `createSignedUrl()`
- **Paiements** : modèle `payment_declarations` — déclaré par les parties, **jamais vérifié par MEETISAN** (mention explicite dans l'UI)
- **Clé service_role** : absente de l'application mobile
- **Idempotency** : `booking_insert_client` RLS + clé UUID UNIQUE empêchent les doublons réseau
- **Audit** : trigger sur confirmations de paiement → `admin_audit_log`
- **Anti-spam** : limite 10 réservations `pending` simultanées par client

---

## Fichiers clés

| Fichier | Rôle |
|---------|------|
| `src/types/booking.ts` | Types TypeScript complets (BookingStatus, Quote, Intervention…) |
| `src/lib/stateMachine.ts` | Machine à états client-side |
| `src/lib/bookings.ts` | API client réservations |
| `src/lib/quotes.ts` | API client devis |
| `src/lib/interventions.ts` | API client interventions, photos, paiements |
| `app/booking/create.tsx` | Création de réservation (3 modes) |
| `app/booking/[id].tsx` | Fiche réservation 360° |
| `app/booking/documents.tsx` | Documents et règlements |
| `app/quotes/[id].tsx` | Vue devis (artisan + client) |
| `app/interventions/[id].tsx` | Suivi intervention + codes |
| `app/(artisan)/missions.tsx` | Centre missions artisan |
| `app/(artisan)/schedule.tsx` | Calendrier artisan |
| `app/(tabs)/requests.tsx` | Demandes client |
| `admin/src/pages/bookings/BookingsPage.tsx` | Admin — liste réservations |
| `admin/src/pages/bookings/InterventionDetailPage.tsx` | Admin — fiche 360° |
| `supabase/migrations/20261130000008_booking_extended.sql` | Schema + machine à états |
| `supabase/migrations/20261130000009_quotes.sql` | Devis + immuabilité |
| `supabase/migrations/20261130000010_interventions.sql` | Interventions + RPC codes |
| `supabase/migrations/20261130000011_security.sql` | Hardening sécurité |
| `__tests__/mission008.test.ts` | 42 tests automatisés |

---

## Tests

190 tests couvrant l'ensemble de la suite (9 suites de tests) :
- **Types et constantes** (10 tests) — labels, FCFA, mapping statuts
- **Machine à états** (12 tests) — transitions valides/invalides par acteur
- **Calcul devis** (8 tests) — `calculateQuoteTotals` avec remises, types, anti-négatif
- **RBAC bookings** (12 tests) — permission `bookings.read`/`bookings.manage` par rôle
- **Intégration sécurité** (17 tests) — 10 scénarios : accès inter-client, immutabilité devis, idempotence, single-use codes, autorisation génération, brute-force protection, injection SQL, fraude montants

---

## Actions manuelles requises avant déploiement

1. Appliquer les 5 migrations en ordre sur Supabase :
   - `20261130000008_booking_extended.sql`
   - `20261130000009_quotes.sql`
   - `20261130000010_interventions.sql`
   - `20261130000011_security.sql`
   - `20261130000012_security_fixes.sql` ← **NOUVEAU** (correctifs audit 008-A)
2. Créer le bucket `meetisan-docs` en mode **Private** si pas déjà fait (Mission 003)
3. Les permissions `authenticated` sur les RPC sont gérées par la migration 010 et 012 (REVOKE PUBLIC + GRANT authenticated)

---

## Contraintes respectées

- ✅ Aucune donnée distante supprimée
- ✅ Aucune clé `service_role` dans l'application mobile
- ✅ RLS jamais désactivé
- ✅ Photos privées uniquement via `createSignedUrl()`
- ✅ Paiements déclarés ≠ vérifiés (mention systématique dans l'UI)
- ✅ Pas de merge sur master avant validation du rapport
- ✅ Mission 009 non commencée
