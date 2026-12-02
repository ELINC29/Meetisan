# Déploiement Admin Center — MEETISAN
**MEETISAN Admin Center — Guide de déploiement**

> ⚠️ Ne pas déployer en production sans autorisation explicite.

---

## Architecture

L'Admin Center (`admin/`) est une application React (Vite + TypeScript + Tailwind CSS) dédiée à l'équipe interne MEEKY'S TECH. Elle se connecte directement à Supabase avec la clé **anon** uniquement — le RBAC est appliqué côté base de données via les politiques RLS.

---

## RBAC — Matrice des rôles

| Rôle | Utilisateurs | Artisans | Documents | Signalements | Litiges | Finances | Paramètres | Admins |
|------|-------------|----------|-----------|-------------|---------|----------|-----------|--------|
| `super_admin` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `admin_ops` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ |
| `cert_agent` | Lecture | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `mod_agent` | Suspension | Lecture | Lecture | ✅ | ❌ | ❌ | ❌ | ❌ |
| `support_agent` | Lecture | Lecture | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `finance_manager` | Lecture | Lecture | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `analyst` | Lecture | Lecture | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## Création du compte SuperAdmin

> Cette procédure ne peut être exécutée qu'une seule fois par un administrateur Supabase.

1. **Créer un compte utilisateur** pour le SuperAdmin via Supabase Dashboard > Authentication > Users > Invite user

2. **Exécuter dans le SQL Editor Supabase** (après création du compte) :
```sql
INSERT INTO public.admin_roles (user_id, email, full_name, role, permissions, is_active)
VALUES (
  '[UUID de l''utilisateur créé à l''étape 1]',
  '[email du SuperAdmin]',
  '[Prénom NOM]',
  'super_admin',
  ARRAY[]::TEXT[],
  TRUE
);
```

3. **Le SuperAdmin peut ensuite créer les autres comptes admin** depuis l'interface Admin Center (Page Admins > Ajouter un admin).

---

## Configuration

```bash
# Depuis admin/
cp .env.example .env
# Renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
```

---

## Développement local

```bash
cd admin/
npm install
npm run dev
# Accessible sur http://localhost:5173
```

---

## Build de production

```bash
cd admin/
npm run build
# Output dans admin/dist/
```

---

## Options d'hébergement recommandées

### Option 1 — Vercel (recommandé, gratuit pour démarrer)
```bash
npm install -g vercel
cd admin/
vercel --prod
```
Variables d'environnement à configurer dans le dashboard Vercel.

### Option 2 — Netlify
```bash
npm install -g netlify-cli
cd admin/
netlify deploy --prod --dir=dist
```

### Option 3 — VPS / Hébergement ivoirien
```bash
# Build local
npm run build

# Copier dist/ sur le serveur
rsync -avz dist/ user@serveur:/var/www/meetisan-admin/

# Nginx config (simplifiée)
# location / { try_files $uri $uri/ /index.html; }
```

---

## Sécurité du déploiement

- Protéger l'accès à l'Admin Center par une restriction IP ou VPN (recommandé)
- Ne jamais exposer l'Admin Center au grand public
- Activer HTTPS obligatoirement
- Configurer un domaine dédié : ex. `admin.meetisan.ci`
- Mettre en place un monitoring des erreurs (Sentry ou équivalent)

---

## Rollback

En cas de problème après déploiement :
1. Identifier le dernier commit stable (`git log --oneline`)
2. Rebuilder depuis ce commit : `git checkout <commit> && npm run build`
3. Redéployer le build précédent

---

## Audit des accès

Tous les accès et actions administrateurs sont enregistrés dans la table `audit_log`. La table est consultable depuis l'Admin Center (Page Audit).

---

*MEEKY'S TECH — MEETISAN v1.0*
