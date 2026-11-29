# MEETISAN — Sécurité Storage Supabase (LOT 4)

**Mission 003 — Sécurité Supabase**  
**Date** : 29 novembre 2026

---

## Inventaire des buckets

| Bucket | Mode | Usage | Statut |
|--------|------|-------|--------|
| `meetisan-docs` | **PRIVÉ** | Documents d'identité artisan (CNI, selfie, avatar) | ✅ Configuré Private (confirmé le 29/11/2026) |
| `artisan-avatars` | PUBLIC | Avatars publics artisan | ⚠️ Non utilisé dans le code actuel |

---

## Bucket `meetisan-docs`

### Configuration actuelle (attendue)
- `public = false` ✅ (confirmé par l'utilisateur le 29/11/2026)
- `file_size_limit` : non défini dans le code → à vérifier via LOT 1 script
- `allowed_mime_types` : non défini dans le code → à vérifier via LOT 1 script

### Structure des chemins
```
{user_id}/avatar.jpg    — Photo de profil (affichage, publique indirectement via URL signée)
{user_id}/id_card.jpg   — Pièce d'identité (CONFIDENTIEL)
{user_id}/selfie.jpg    — Selfie avec pièce (CONFIDENTIEL)
```

### Problèmes identifiés

#### SEC-004 : contentType hardcodé `image/jpeg`
**Fichier** : `app/auth/verify.tsx:85`  
**Problème** : Le code uploade toujours avec `contentType: "image/jpeg"` sans vérifier le type réel du fichier sélectionné.  
**Risque** : Upload de fichiers non-JPEG (PDF, SVG, HTML) déguisés en `.jpg`. Un SVG malveillant peut contenir du JavaScript.  
**Correction** :
```typescript
// À la place de contentType: "image/jpeg", utiliser :
const mimeType = blob.type || "image/jpeg";
const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
if (!allowedMimes.includes(mimeType)) {
  throw new Error("Type de fichier non autorisé. Utilisez JPG, PNG ou WebP.");
}
// Et côté Supabase bucket, définir allowed_mime_types
```

**Correction bucket** (via Supabase Dashboard → Storage → meetisan-docs → Edit) :
```json
{
  "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"],
  "file_size_limit": 5242880
}
```
(5MB = 5 * 1024 * 1024)

#### SEC-005 : Pas de limite de taille de fichier
**Problème** : Aucune limite configurée → un artisan peut uploader des fichiers de très grande taille.  
**Risque** : Abus de stockage, déni de service potentiel.  
**Correction** : Définir `file_size_limit = 5242880` (5MB) dans la configuration du bucket.

#### SEC-006 : Politiques RLS Storage non définies (à confirmer)
**Problème** : Si les politiques `storage.objects` ne sont pas définies, tout utilisateur authentifié peut lire les documents de tous les artisans.  
**Risque** : Accès non autorisé aux CNI et selfies des artisans — CRITIQUE.  
**Correction** : Appliquer `supabase/migrations/20261129000001_rls_policies.sql` sections 8 et 9.

#### SEC-007 : URL signées stockées dans la DB
**Fichier** : `app/auth/verify.tsx:93-100`  
**Problème** : Les URLs signées (7 jours) sont stockées dans `artisans.avatar_url`, `artisans.id_card_url`, `artisans.selfie_url`. Après 7 jours, ces URLs expirent.  
**Risque** : L'interface affichera des images brisées. Un artisan devra re-soumettre ou les URLs doivent être régénérées.  
**Recommandation** : Stocker le chemin relatif (`{user_id}/avatar.jpg`) dans la DB, pas l'URL signée. Générer l'URL signée à la volée lors de chaque lecture.  
**Impact** : Changement de comportement significatif → à planifier en Mission 004.

---

## Bucket `artisan-avatars`

### État actuel
Non utilisé dans le code source actuel (aucun upload vers ce bucket dans le code analysé).

### Usage prévu (spéculatif)
Probablement destiné aux avatars publics des artisans (accessibles sans authentification pour l'affichage dans la liste).

### Problème de conception
Le code actuel uploade l'avatar vers `meetisan-docs` (bucket privé) et génère une URL signée 7 jours. Cela signifie que les photos de profil des artisans (non confidentielles) sont traitées comme des documents sensibles, avec un TTL court.

**Recommandation** : Séparer les deux cas d'usage :
- `avatar.jpg` → `artisan-avatars` (bucket public, URL permanente)  
- `id_card.jpg` + `selfie.jpg` → `meetisan-docs` (bucket privé, URL signée longue durée)

---

## Checklist de validation (après application des corrections)

| Vérification | Méthode | Attendu |
|--------------|---------|---------|
| Bucket `meetisan-docs` est privé | LOT 1 Section I1 | `is_public = false` |
| Politiques RLS storage définies | LOT 1 Section I2 | 4 politiques `meetisan-docs` |
| Isolement owner correct | LOT 6 Test T12 | Artisan B ne peut pas lire docs de A |
| MIME type restreint | LOT 1 Section I1 | `allowed_mime_types = [...]` |
| Limite de taille | LOT 1 Section I1 | `file_size_limit = 5242880` |
| Chemin correct par artisan | LOT 1 Section I3 | `name` commence par `{user_id}/` |
| Owner = user_id dans le path | LOT 1 Section I3 | `owner = user_id dans le path` |

---

## Actions manuelles requises

### Action 1 : Configurer les MIME types sur `meetisan-docs`
Supabase Dashboard → Storage → Buckets → meetisan-docs → Edit bucket :
- File size limit : `5242880` (5MB)
- Allowed MIME types : `image/jpeg, image/png, image/webp`

### Action 2 : Appliquer les politiques RLS Storage
Exécuter `supabase/migrations/20261129000001_rls_policies.sql` sections 8 et 9 dans le SQL Editor.

### Action 3 : Vérifier le bucket `artisan-avatars`
Confirmer s'il est utilisé et configurer ses politiques si nécessaire.
