# Architecture de facturation MEETISAN

## Vue d'ensemble

```
Client mobile / web
    │
    ├── createOrder() → orders (reference unique)
    │
    ├── initiatePayment(provider) → payments (internal_reference)
    │   │
    │   └── Redirection fournisseur (CinetPay / Wave / ...)
    │          │
    │          └── Webhook → Edge Function Supabase (vérification serveur)
    │                 │
    │                 ├── verify signature
    │                 ├── verify amount == order.total_xof
    │                 ├── verify reference
    │                 ├── idempotency check
    │                 │
    │                 └── update payment.status = 'succeeded'
    │                        └── activate subscription
    │                        └── record_ledger_entry()
    │
    └── Paiement manuel → manual_payments (pending → admin review → validated/rejected)
```

## Séparation des responsabilités

| Table | Rôle |
|-------|------|
| `commercial_plans` | Catalogue des offres |
| `subscriptions` | État abonnement utilisateur |
| `orders` | Commandes (panier) |
| `payments` | Transactions fournisseur |
| `financial_ledger` | Registre comptable immuable |

## Règles d'or

1. **Jamais activer un abonnement sur redirection client** — attendre le webhook
2. **Montant de référence = `orders.total_xof`** — jamais ce que le client envoie
3. **Idempotence** — même webhook reçu 2 fois = 1 traitement
4. **Registre immuable** — corrections par contre-écritures uniquement
5. **Secrets API** — Supabase Vault ou .env.production uniquement
