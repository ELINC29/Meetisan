# Plan Commercial 90 Jours — MEETISAN
**MEEKY'S TECH · Mission 015-B · Décembre 2026**

> Ce plan est un guide opérationnel. Les données marquées [À REMPLIR] nécessitent des décisions internes de MEEKY'S TECH.

---

## État de la monétisation

### Plans disponibles (migration 020, seed en base)

| Plan | Cible | Mensuel | Annuel | Essai | Statut |
|------|-------|---------|--------|-------|--------|
| Starter | Artisans | Gratuit | — | — | ✅ Actif |
| Pro | Artisans | 5 000 FCFA | 50 000 FCFA | 7 jours | ✅ Actif |
| Business | Artisans | 15 000 FCFA | 150 000 FCFA | 7 jours | ✅ Actif |
| Elite | Artisans | 25 000 FCFA | 250 000 FCFA | 7 jours | ✅ Actif |
| Business Essential | Organisations | 10 000 FCFA | 100 000 FCFA | 14 jours | ✅ Actif |
| Business Pro | Organisations | 25 000 FCFA | 250 000 FCFA | 14 jours | ✅ Actif |
| Business Corporate | Organisations | 50 000 FCFA | 500 000 FCFA | 14 jours | ✅ Actif |
| Business Enterprise | Organisations | Sur devis | — | — | 🔄 Draft |

> ⚠️ **Les paiements réels restent désactivés.** L'infrastructure est en place mais aucun prestataire de paiement n'est activé en production.

---

## Fournisseurs de paiement

### Recommandations pour la Côte d'Ivoire

| Fournisseur | Mobile Money | Carte | Intégration | Statut |
|-------------|-------------|-------|-------------|--------|
| **CinetPay** | OM, MTN, Wave, Moov | Visa/MC | API REST | ⚠️ À configurer |
| **Fedapay** | OM, MTN, Moov | Visa/MC | API REST | ⚠️ À configurer |
| **Wave CI** | Wave uniquement | — | API REST | ⚠️ À configurer |

**Recommandation** : CinetPay ou Fedapay couvrent le marché ivoirien le plus largement.

### Étapes d'activation

1. Créer un compte marchand chez le prestataire choisi
2. Obtenir les clés API de test (sandbox)
3. Développer et tester le flux de paiement en sandbox
4. Soumettre le KYC entreprise (RCCM, documents MEEKY'S TECH)
5. Obtenir les clés de production après validation KYC
6. **Validation explicite MEEKY'S TECH avant activation production**

### Variables d'environnement à ajouter

```bash
# .env — NE PAS VERSIONNER
PAYMENT_PROVIDER_API_KEY=...           # Clé secrète (côté Edge Functions uniquement)
EXPO_PUBLIC_PAYMENT_PROVIDER=cinetpay  # Identifier le prestataire (non sensible)
```

---

## Plan de lancement — 90 jours

### Phase 1 — Alpha privée (J1 à J30)
**Objectif : valider le produit avec 20–50 utilisateurs contrôlés**

| Semaine | Action | Responsable |
|---------|--------|-------------|
| S1–S2 | Recruter 10 artisans pilotes (Abidjan) | MEEKY'S TECH |
| S1–S2 | Recruter 10–20 clients testeurs | MEEKY'S TECH |
| S2 | Distribuer l'APK preview (Android d'abord) | Technique |
| S3–S4 | Recueillir les retours, corriger les bugs | Technique |
| S4 | Revue des métriques pilotes | MEEKY'S TECH |

**Métriques cibles Alpha :**
- Taux de complétion d'une réservation > 70%
- 0 bug bloquant
- NPS (recommandation) > 50

---

### Phase 2 — Bêta contrôlée (J31 à J60)
**Objectif : 200 artisans, 500 clients, 1er revenu**

| Semaine | Action | Responsable |
|---------|--------|-------------|
| S5–S6 | Recrutement artisans (Abidjan : Cocody, Plateau, Adjamé) | MEEKY'S TECH |
| S6 | Activation paiement sandbox (tests internes) | Technique |
| S7 | Publication sur Google Play (accès restreint) | Technique |
| S7–S8 | Campagne de communication ciblée (WhatsApp, réseaux sociaux) | Marketing |
| S8 | Revue des métriques bêta | MEEKY'S TECH |

**Métriques cibles Bêta :**
- 200 artisans inscrits, 50+ certifiés
- 500 clients inscrits
- 50+ réservations complètes
- Conversion Starter → Pro > 10%

---

### Phase 3 — Lancement public (J61 à J90)
**Objectif : lancement officiel, paiements réels actifs**

| Semaine | Action | Responsable |
|---------|--------|-------------|
| S9 | Validation juridique des CGU/CGV | Conseil juridique |
| S9 | Activation paiements réels (après autorisation) | Technique + MEEKY'S TECH |
| S9 | Publication iOS App Store | Technique |
| S10 | Lancement officiel · Communiqué de presse | MEEKY'S TECH |
| S10–S12 | Campagne de recrutement artisans (toutes zones CI) | Marketing |
| S12 | Revue des métriques J90 | MEEKY'S TECH |

**Métriques cibles J90 :**
- 1 000 artisans inscrits, 300+ certifiés
- 5 000 clients inscrits
- [À REMPLIR] FCFA de GMV (Gross Merchandise Value)
- MRR (Monthly Recurring Revenue) abonnements > [À REMPLIR] FCFA

---

## Stratégie de recrutement artisans

### Métiers prioritaires (demande forte en Côte d'Ivoire)
1. 🔧 Plombiers
2. ⚡ Électriciens
3. 🎨 Peintres
4. 🪵 Menuisiers / Charpentiers
5. ❄️ Climatisation / Réfrigération
6. 🏗️ Maçons / Carreleurs
7. 🔒 Serruriers
8. 🌿 Jardinage / Espaces verts

### Canaux de recrutement
- Associations professionnelles d'artisans (FIPME, CCI-CI)
- Réseaux WhatsApp de métiers
- Bouche-à-oreille (programme de parrainage artisan)
- Présence terrain dans les marchés et zones d'activité artisanale
- Formation / sensibilisation au numérique

---

## Contraintes légales avant activation paiements

- [ ] Validation CGU/CGV par un conseil juridique ivoirien
- [ ] Validation Politique de confidentialité (conformité loi 2013-450)
- [ ] KYC marchand validé par le prestataire de paiement
- [ ] Accord de traitement des données avec le prestataire de paiement
- [ ] [À REMPLIR — autorisation BCEAO si applicable selon les volumes]

---

*MEEKY'S TECH — MEETISAN v1.0 · Plan confidentiel interne*
