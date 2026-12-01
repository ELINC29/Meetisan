# Fournisseurs de paiement — Évaluation

## Contexte

Évaluation des solutions de paiement accessibles aux entreprises ivoiriennes pour MEETISAN.
Marché cible : Côte d'Ivoire. Devise : XOF (Franc CFA).

> ⚠️ Aucun compte marchand n'a été créé. Aucun paiement réel activé.
> Les informations ci-dessous sont basées sur la documentation publique disponible.

---

## Comparatif

### 1. CinetPay ⭐ (Recommandé en priorité)

| Critère | Détail |
|---------|--------|
| **Disponibilité CI** | ✅ Oui — entreprise ivoirienne (Abidjan) |
| **API REST** | ✅ Oui — documentation complète |
| **Sandbox** | ✅ Oui — sandbox disponible |
| **Webhooks** | ✅ Oui — notifications IPN |
| **Paiements mobiles CI** | ✅ MTN, Moov, Orange, Wave, carte |
| **Paiements récurrents** | ⚠️ Manuel — pas de débit automatique natif |
| **Frais indicatifs** | ~1,5–3,5% selon le canal |
| **Remboursements** | ✅ Via API ou dashboard |
| **Documentation** | https://docs.cinetpay.com |
| **Ouverture compte** | Documents entreprise RCCM + NIF |

**Remarque** : CinetPay est le fournisseur le plus utilisé pour les API de paiement en Côte d'Ivoire. L'intégration sandbox est possible sans création de compte marchand.

---

### 2. Wave Business

| Critère | Détail |
|---------|--------|
| **Disponibilité CI** | ✅ Oui |
| **API REST** | ✅ Wave Business API |
| **Sandbox** | ✅ Sandbox disponible |
| **Webhooks** | ✅ Oui |
| **Paiements mobiles** | Wave uniquement |
| **Paiements récurrents** | ⚠️ Pas natif |
| **Frais indicatifs** | ~1% |
| **Documentation** | https://docs.wave.com/business |
| **Ouverture compte** | Entreprise formellement enregistrée |

---

### 3. Orange Money (Business)

| Critère | Détail |
|---------|--------|
| **Disponibilité CI** | ✅ Oui |
| **API** | ✅ Orange Business API (CI) |
| **Sandbox** | ⚠️ Accès sur demande |
| **Webhooks** | ✅ Notifications |
| **Canal** | Orange Money uniquement |
| **Frais** | ~2–3% |
| **Ouverture compte** | Accord commercial Orange CI |

---

### 4. PayDunya

| Critère | Détail |
|---------|--------|
| **Disponibilité CI** | ✅ Oui (Sénégal + CI) |
| **API** | ✅ REST avec SDK PHP/Python |
| **Sandbox** | ✅ Oui |
| **Webhooks** | ✅ Oui |
| **Canaux** | Orange, MTN, Wave, Carte |
| **Documentation** | https://paydunya.com/docs |

---

## Recommandation

| Priorité | Fournisseur | Raison |
|----------|-------------|--------|
| 1 | **CinetPay** | Couverture multi-opérateurs CI, API mature, sandbox disponible, entreprise ivoirienne |
| 2 | **Wave Business** | Popularité croissante, API simple, frais faibles |
| 3 | **PayDunya** | Fallback multi-canaux |
| 4 | **Orange Money** | Canal complémentaire, accord commercial requis |

---

## Architecture recommandée

```
Client mobile
  ↓ createOrder()
  ↓ initiatePayment(provider="cinetpay")
  → Redirection/deeplink vers CinetPay
  → Paiement utilisateur
  → Webhook CinetPay → Edge Function Supabase
  → Vérification signature + montant + référence
  → Activation abonnement
```

## Sécurité webhooks

- Vérifier la signature HMAC à chaque webhook
- Vérifier le montant reçu == montant commandé
- Vérifier la référence interne
- Idempotence : ignorer les doublons
- Ne jamais activer un abonnement sur redirection client seule

## Prérequis avant activation

1. Création compte marchand CinetPay (documents RCCM + NIF)
2. Configuration Edge Function Supabase pour webhooks
3. Stockage sécurisé des secrets API (Supabase Vault ou .env.production)
4. Tests complets en sandbox
5. Validation juridique CGV + mentions légales

## Coûts estimés

| Volume mensuel | Frais CinetPay (~2%) |
|----------------|---------------------|
| 100 000 FCFA | ~2 000 FCFA |
| 500 000 FCFA | ~10 000 FCFA |
| 2 000 000 FCFA | ~40 000 FCFA |

> Les frais réels varient selon les canaux et la négociation commerciale.
