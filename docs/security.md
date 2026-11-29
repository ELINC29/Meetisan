# Sécurité — MEETISAN

## Modèle de sécurité

MEETISAN utilise Supabase comme backend. La sécurité repose sur deux couches complémentaires :

| Couche | Mécanisme | Responsabilité |
|--------|-----------|----------------|
| Couche données | Politiques RLS Supabase | Sécurité effective |
| Couche UI | NavigationGuard + useAuth | Expérience utilisateur |

**Les gardes de navigation ne remplacent pas les politiques RLS.**  
Un utilisateur malveillant peut contourner la navigation — les RLS doivent toujours être configurées.

---

## Variables d'environnement

### Clé anon Supabase
La clé `EXPO_PUBLIC_SUPABASE_ANON_KEY` est une clé **publique** embarquée dans le bundle.  
Elle est visible dans le code compilé. C'est son comportement normal pour une application cliente Supabase.

**Elle ne protège pas vos données** — les politiques RLS le font.

### Ce qui ne doit JAMAIS apparaître côté client
- Clé `service_role` Supabase
- Clés privées de paiement (Stripe, CinetPay, etc.)
- Mots de passe de base de données
- Clés d'API serveur tierces

---

## Documents d'identité — Actions manuelles requises

### État actuel
Le bucket `meetisan-docs` stocke les pièces d'identité (CNI, selfie) des artisans.  
L'application génère maintenant des **URL signées** (7 jours) au lieu d'URL publiques permanentes.

### ⚠️ Action manuelle requise dans Supabase Dashboard

Pour que les URL signées aient un effet protecteur, le bucket DOIT être configuré en **Private** :

1. Ouvrir **Supabase Dashboard → Storage**
2. Cliquer sur le bucket **`meetisan-docs`**
3. Paramètres → désactiver **"Public bucket"**
4. Ajouter une politique de lecture RLS pour les admins uniquement

**Sans cette étape, les documents restent accessibles sans authentification.**

### Bucket `artisan-avatars`
Photos de profil — peut rester public (pas de données sensibles).

---

## Authentification et rôles

### Résolution du rôle
Le rôle utilisateur est résolu depuis la base de données :
1. Requête `artisans` (user_id = auth.uid()) → rôle `artisan`
2. Requête `profiles` (id = auth.uid()) → rôle `client`

**Ce rôle ne vient jamais de :**
- Paramètres URL (`?type=artisan`)
- `user_metadata` (modifiable par l'utilisateur)
- Stockage local (AsyncStorage)

### Expiration de session
Supabase gère automatiquement le rafraîchissement des tokens JWT (`autoRefreshToken: true`).  
L'événement `TOKEN_REFRESHED` dans `AuthProvider` maintient le rôle synchronisé.

---

## Git et secrets

### Historique contaminé
La clé anon Supabase était présente dans `src/lib/supabase.ts` avant la mission 002.  
Elle est visible dans le commit initial (`master`).

**Si le dépôt est public ou partagé :**
1. Régénérer la clé anon dans Supabase Dashboard → Project Settings → API → Regenerate
2. Mettre à jour le fichier `.env` avec la nouvelle clé
3. Envisager de réécrire l'historique git (`git filter-branch` ou `git-filter-repo`)

---

## Vulnérabilités connues (état post-mission-002)

| ID | Description | Statut |
|----|-------------|--------|
| SEC-001 | Credentials Supabase hardcodés | **CORRIGÉ** (externalisés en .env) |
| SEC-002 | URL publiques pour documents d'identité | **ATTÉNUÉ** (URL signées, bucket manuel) |
| SEC-003 | Pas de garde d'authentification racine | **CORRIGÉ** (NavigationGuard) |
| SEC-004 | Rôle déterminé côté client par requête DB | **Acceptable** (DB est source d'autorité) |
| SEC-005 | Subscription Realtime sans filtre (messages.tsx) | **En attente** (correctif prévu mission 003) |
| SEC-006 | .gitignore ne couvrait pas `.env` simple | **CORRIGÉ** |
