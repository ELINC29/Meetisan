# Guide EAS Build — MEETISAN
**Expo Application Services (EAS) — Préproduction & Production**

> Actions manuelles requises — MEEKY'S TECH doit exécuter ces commandes avec son compte Expo.

---

## Prérequis

- Compte Expo (expo.dev)
- Compte Apple Developer Program (99 USD/an) pour iOS
- Compte Google Play Console (25 USD unique) pour Android
- EAS CLI installé : `npm install -g eas-cli`

---

## Étape 1 — Connexion et initialisation EAS

```bash
# Se connecter au compte Expo MEEKY'S TECH
eas login

# Initialiser le projet EAS (depuis la racine meetisan/)
eas init
```

Après `eas init`, copier le projectId généré dans `app.json > extra.eas.projectId`.

---

## Étape 2 — Configuration des credentials

### Android
```bash
# Laisser EAS gérer automatiquement le keystore (recommandé)
eas credentials --platform android
```

### iOS
```bash
# Laisser EAS gérer automatiquement les provisioning profiles
eas credentials --platform ios
```

---

## Étape 3 — Variables d'environnement EAS

Dans le dashboard EAS (expo.dev/projects/meetisan/environment-variables), ajouter :

| Variable | Valeur | Profils |
|----------|--------|---------|
| `EXPO_PUBLIC_SUPABASE_URL` | URL Supabase | development, preview, production |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clé anon Supabase | development, preview, production |

> ⚠️ Ne JAMAIS ajouter `service_role` dans les variables EAS.

---

## Étape 4 — Builds

### APK de développement (test rapide)
```bash
eas build --platform android --profile development
```

### APK de preview (tests internes)
```bash
eas build --platform android --profile preview
```
Télécharger l'APK depuis expo.dev et l'installer directement sur un appareil Android.

### Build production Android (AAB pour Play Store)
```bash
eas build --platform android --profile production
```

### Build production iOS (pour App Store)
```bash
eas build --platform ios --profile production
```

---

## Étape 5 — Notifications push

```bash
# Vérifier la configuration des notifications push
eas credentials --platform android
eas credentials --platform ios
```

Pour iOS, un **certificat push APNs** est nécessaire. EAS le gère automatiquement si les credentials Apple Developer sont configurés.

---

## Étape 6 — Soumission aux stores

```bash
# Google Play Store
eas submit --platform android --profile production

# Apple App Store
eas submit --platform ios --profile production
```

---

## État actuel

| Élément | Statut |
|---------|--------|
| `eas.json` | ✅ Créé (3 profils : development, preview, production) |
| `app.json` | ✅ Mis à jour (bundleIdentifier, package, permissions) |
| `expo-notifications` plugin | ✅ Configuré dans app.json |
| `expo-location` plugin | ✅ Configuré dans app.json |
| EAS projectId | ✅ **61ec3151-a123-4e5f-ba16-1f6500e5b91a** |
| Apple Developer Account | ⚠️ **À configurer** |
| Google Play Console | ⚠️ **À configurer** |
| Credentials iOS (APNs) | ⚠️ **À générer via `eas credentials`** |
| Credentials Android (Keystore) | ⚠️ **À générer via `eas credentials`** |

---

## Checklist de test sur appareils physiques (LOT 5)

### Android (minimum : Android 10 / API 29)
- [ ] Installation APK preview sans erreur
- [ ] Authentification (connexion / inscription) fonctionnelle
- [ ] Notifications push reçues (artisan notifié d'une réservation)
- [ ] Géolocalisation active (recherche d'artisans autour)
- [ ] Upload photo de profil (artisan-avatars)
- [ ] Envoi de pièce jointe dans une conversation (message-media)
- [ ] Affichage correct splash screen et icône
- [ ] Passage entre espace client et espace artisan
- [ ] Réservation : cycle complet (demande → acceptation → intervention → clôture)
- [ ] Avis après intervention
- [ ] Mode sombre fonctionnel (Design System M013)

### iOS (minimum : iOS 15)
- [ ] Même checklist que Android
- [ ] Permission notifications demandée correctement
- [ ] Permission localisation demandée correctement
- [ ] Pas de crash sur iPad (supportsTablet: true)

### Tests de non-régression
- [ ] Les 619 tests automatisés passent sur CI
- [ ] TypeScript : 0 erreur (mobile + admin)

---

*MEEKY'S TECH — MEETISAN v1.0*
