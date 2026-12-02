# Politique de Certification des Artisans — MEETISAN
**MEEKY'S TECH** · Version 1.0

---

## 1. Objectif

La certification MEETISAN vise à garantir aux Clients l'identité, la légalité et la compétence des Artisans présents sur la Plateforme. Elle repose sur la vérification documentaire réalisée par des agents habilités de MEEKY'S TECH.

---

## 2. Niveaux de vérification

| Niveau | Badge | Critères |
|--------|-------|----------|
| Non vérifié | Aucun | Profil créé, aucun document fourni |
| En cours | 🔄 | Dossier soumis, en cours d'examen |
| Vérifié | ✅ | Identité confirmée, activité légale confirmée |
| Expert | ⭐ | Vérifié + qualification métier confirmée + réputation > seuil |
| Suspendu | ❌ | Vérification révoquée suite à manquement |

---

## 3. Processus de vérification

1. **Soumission** : L'Artisan soumet ses documents via l'application
2. **Accusé de réception** : Notification dans les 24h ouvrées
3. **Examen** : Vérification par un agent certifié dans un délai de **[À REMPLIR — ex. 3 à 7] jours ouvrés**
4. **Décision** : Validation, demande de compléments ou refus motivé
5. **Notification** : L'Artisan est notifié du résultat

---

## 4. Documents acceptés

- Pièce d'identité : CNI ivoirienne, passeport, titre de séjour valide
- Justificatif d'activité : Registre du Commerce et du Crédit Mobilier (RCCM), récépissé de déclaration d'activité, attestation fiscale, carte professionnelle délivrée par une autorité compétente
- Qualification : diplôme, certificat d'apprentissage, attestation de formation reconnue

---

## 5. Sécurité des documents

- Les documents sont stockés dans un bucket Supabase privé (`meetisan-docs`)
- L'accès est strictement limité aux agents de certification habilités (`cert_agent`) et aux administrateurs
- Les accès sont tracés dans le journal d'audit
- Les URLs d'accès sont signées et temporaires (3 600 secondes maximum)
- Les documents ne sont jamais transmis à des tiers sans autorisation légale

---

## 6. Révocation

La certification peut être révoquée en cas de :
- Découverte de faux documents
- Comportement contraire à la Charte des Artisans
- Décision judiciaire
- Demande de l'Artisan

La révocation est notifiée à l'Artisan et son profil est marqué "suspendu" jusqu'à régularisation ou exclusion définitive.

---

## 7. Recours

L'Artisan peut contester une décision de refus ou de révocation en adressant un recours motivé à [À REMPLIR — adresse e-mail dédiée]. MEEKY'S TECH s'engage à répondre dans un délai de **[À REMPLIR] jours ouvrés**.

---

*MEEKY'S TECH — MEETISAN v1.0*
