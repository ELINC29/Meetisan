# Bibliothèque de composants UI

**Source** : `src/components/ui/`  
**Export** : `src/components/ui/index.ts`

---

## Button

```tsx
<Button
  label="Réserver"
  variant="primary"   // primary | secondary | ghost | danger | artisan | emerald
  size="md"           // sm | md | lg
  loading={false}
  iconLeft={<Icon />}
  onPress={handler}
/>
```

Variantes : `primary` (orange), `artisan` (brun foncé), `emerald` (vert), `ghost` (transparent), `danger` (rouge).  
Animation spring scale 0.96 au press.

---

## Input

```tsx
<Input
  label="Email"
  value={email}
  onChangeText={setEmail}
  error="Email invalide"
  hint="Format attendu : user@domain.com"
  variant="default"   // default | filled
/>
```

---

## Card

```tsx
<Card variant="elevated" padding="md" onPress={handler}>
  {children}
</Card>
```

Variantes : `default` (bordure), `elevated` (ombre), `outlined` (bordure accentuée), `muted` (fond grisé).

---

## Badge

```tsx
<Badge
  label="En cours"
  variant="warning"   // default | primary | success | warning | danger | info | neutral | artisan | emerald | gold | silver | elite
  size="sm"           // sm | md
  dot={true}
/>
```

---

## Avatar

```tsx
<Avatar
  uri="https://..."
  name="Koné Moussa"
  size="md"           // xs(28) | sm(36) | md(44) | lg(56) | xl(72) | 2xl(96)
  verified={true}
/>
```

Affiche les initiales si `uri` absent ou erreur de chargement.

---

## ArtisanCard

```tsx
<ArtisanCard
  artisan={{
    id, name, metier, city,
    avatar_url, is_verified, is_boosted,
    rating_avg, rating_count,
    is_available, hourly_rate_xof,
  }}
  onPress={handler}
/>
```

---

## StatCard

```tsx
<StatCard
  icon="📋"
  value="12"
  label="En attente"
  sub="+3 ce mois"
  color={Colors.warning}
/>
```

---

## EmptyState

```tsx
<EmptyState
  icon="🔍"
  title="Aucun résultat"
  description="Essayez d'autres filtres"
  action={{ label: "Réinitialiser", onPress: reset }}
  variant="default"   // default | compact
/>
```

---

## StatusIndicator

```tsx
<StatusIndicator
  status="in_progress"
  label="En cours"
  showDot={true}
/>
```

Statuts reconnus : `pending | confirmed | in_progress | completed | cancelled | disputed | active | trialing | expired | past_due | grace_period | suspended | succeeded | failed | initiated | refunded | verified | rejected`.

---

## Skeleton

```tsx
<Skeleton width={200} height={16} borderRadius={8} />
<ArtisanCardSkeleton />
<HomeSkeletons />  // 3 cartes artisans en chargement
```

---

## ProgressBar

```tsx
<ProgressBar
  value={65}          // 0-100
  label="650 pts pour Gold"
  showPercent={true}
  color={Colors.tierGold}
/>
```

Animation Animated.timing 600ms à chaque changement de valeur.

---

## Timeline

```tsx
<Timeline
  events={[
    { id: "1", label: "Demande envoyée", status: "completed", date: "01/12/2026" },
    { id: "2", label: "Artisan en route", status: "active", icon: "🚗" },
    { id: "3", label: "Intervention", status: "pending" },
  ]}
/>
```

Statuts : `completed` (émeraude), `active` (orange), `pending` (gris), `cancelled` (rouge).

---

## Stepper

```tsx
<Stepper
  steps={[
    { id: "s1", label: "Devis", description: "Choisissez votre offre" },
    { id: "s2", label: "Planification" },
    { id: "s3", label: "Intervention" },
  ]}
  currentStep={1}    // 0-indexed
  onStepPress={setStep}
/>
```
