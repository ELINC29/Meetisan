# Mission 006 — Administration, certification, modération et gouvernance

**Statut :** Terminée  
**Branche :** `feat/mission-006-admin-certification`  
**Date :** 2026-11-30  
**Développeur :** ELINC29 / MEEKY'S TECH

---

## Résumé

Cette mission met en place le **MEETISAN ADMIN CENTER** : un panel d'administration web indépendant de l'application mobile, permettant aux équipes MEEKY'S TECH de gérer clients, artisans, dossiers de certification, signalements, litiges, tickets support, catégories, admins, et de consulter les journaux d'audit et les statistiques.

---

## LOTs livrés

| LOT | Description | Statut |
|-----|-------------|--------|
| LOT 0 | Audit de l'existant | ✅ |
| LOT 1 | Architecture de base (Vite + React + TS + Tailwind) | ✅ |
| LOT 2 | Gestion des administrateurs | ✅ |
| LOT 3 | Dashboard avec KPIs | ✅ |
| LOT 4 | Gestion des clients | ✅ |
| LOT 5 | Gestion des artisans | ✅ |
| LOT 6 | Workflow de certification | ✅ |
| LOT 7 | Visualisation des documents | ✅ |
| LOT 8 | Modération des signalements | ✅ |
| LOT 9 | Gestion des litiges | ✅ |
| LOT 10 | Support et tickets | ✅ |
| LOT 11 | Gestion des catégories/métiers | ✅ |
| LOT 12 | Notifications admin | ✅ |
| LOT 13 | Journal d'audit | ✅ |
| LOT 14 | Statistiques et exports | ✅ |
| LOT 15 | Tests (25 nouveaux tests RBAC + certification) | ✅ |
| LOT 16 | Documentation | ✅ |

---

## Architecture technique

```
admin/                    # Application web indépendante
├── src/
│   ├── types/admin.ts    # Types TypeScript stricts
│   ├── lib/
│   │   ├── supabase.ts   # Client Supabase (clé anon uniquement)
│   │   ├── rbac.ts       # Matrice de permissions RBAC
│   │   ├── audit.ts      # Journalisation des actions
│   │   └── notifications.ts
│   ├── contexts/
│   │   └── AdminContext.tsx  # Contexte global + Realtime
│   ├── hooks/
│   │   ├── useAdminAuth.ts
│   │   ├── usePermission.ts
│   │   └── usePagination.ts
│   ├── components/
│   │   ├── layout/       # Sidebar, Topbar, AdminLayout, ProtectedRoute
│   │   └── ui/           # Badge, Button, Modal, Pagination…
│   └── pages/            # Une page par fonctionnalité
supabase/migrations/
└── 20261130000003_admin_tables.sql  # Tables + RLS
__tests__/
└── admin-rbac.test.ts    # 25 tests RBAC + certification
```

---

## RBAC — 7 rôles, 16 permissions

| Rôle | Permissions clés |
|------|-----------------|
| `super_admin` | Toutes (16/16) |
| `admin_ops` | Utilisateurs, artisans, documents, signalements, litiges, catégories, settings |
| `cert_agent` | Artisans, documents, certification |
| `mod_agent` | Utilisateurs, artisans, documents, signalements |
| `support_agent` | Utilisateurs, artisans, litiges |
| `finance_manager` | Lecture finances + analytiques |
| `analyst` | Lecture seule (users, artisans, analytics, audit) |

---

## Migration SQL

Fichier : `supabase/migrations/20261130000003_admin_tables.sql`

Nouvelles tables :
- `admin_roles` — rôles et permissions des administrateurs
- `reports` — signalements utilisateurs
- `disputes` — litiges artisan/client
- `support_tickets` + `ticket_messages` — support intégré
- `audit_log` — journal immuable des actions admin
- `admin_notifications` — notifications temps réel

Colonnes ajoutées :
- `profiles.is_suspended`, `profiles.suspension_reason`
- `artisans.is_suspended`, `artisans.correction_note`
- `artisans.verification_status` ← valeur `revoked` ajoutée
- `categories.display_order`, `categories.is_active`

Toutes les tables ont RLS activé avec des politiques strictes.

---

## Sécurité

- Clé `anon` uniquement côté client — aucune `service_role` exposée
- RLS actif sur toutes les nouvelles tables
- Documents sensibles : URLs signées (5 min d'expiry), jamais `getPublicUrl()`
- Chaque accès à un document est journalisé dans `audit_log`
- Notes internes des tickets séparées des réponses visibles par l'utilisateur (`is_internal`)
- Déactivation de catégorie bloquée si des artisans actifs l'utilisent

---

## Tests

**Suite :** `__tests__/admin-rbac.test.ts`  
**Résultat :** 103/103 tests passent (78 existants + 25 nouveaux)

Les 25 nouveaux tests couvrent :
- Structure des 7 rôles RBAC
- Fonctions `hasPermission`, `getRolePermissions`, `canManageAdmins`, `canReadDocuments`
- Workflow de certification (transitions d'état)
- Invariants de sécurité (permissions jamais excessives)

---

## Actions manuelles requises avant déploiement

1. **Appliquer la migration SQL** via la console Supabase ou `supabase db push` (environnement de staging d'abord)
2. **Créer le premier super_admin** manuellement dans la table `admin_roles` via la console Supabase
3. **Configurer le bucket** `meetisan-docs` en mode privé (si ce n'est pas déjà fait)
4. **Créer le fichier `.env`** dans `admin/` avec les variables de `admin/.env.example`
5. **Lancer** `npm install && npm run build` dans `admin/`

---

## Notes importantes

- Le panel admin est une **SPA déployable séparément** de l'application mobile
- Ne pas merger sur `master` avant validation du rapport final
- Ne pas commencer la Mission 007
