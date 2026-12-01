# MEETISAN Design System

**Version** : 1.0 (Mission 013)  
**Tokens** : `src/design/tokens.ts`  
**Composants** : `src/components/ui/`

---

## Philosophie

Le design system MEETISAN repose sur trois principes :

1. **Tokens avant tout** — toute valeur de couleur, espacement, rayon ou ombre est un token nommé, jamais une valeur littérale dans les composants.
2. **Composants autonomes** — chaque composant est testable sans Supabase ni état global.
3. **Hiérarchie claire** : `tokens → composants → écrans`

---

## Palette principale

| Token | Valeur | Usage |
|-------|--------|-------|
| `Colors.primary` | `#E8500A` | CTA, liens, focus |
| `Colors.artisan` | `#1C0A00` | Espace artisan, header sombre |
| `Colors.secondary` | `#059669` | Succès, émeraude, confirmations |
| `Colors.accent` | `#D97706` | Ambre, avertissements |
| `Colors.background` | `#FFF8F0` | Fond app (warm, ≠ blanc pur) |
| `Colors.surface` | `#FFFFFF` | Cartes, modales |
| `Colors.textPrimary` | `#1C1412` | Corps de texte principal |

## Niveaux de fidélité

| Niveau | Token | Valeur |
|--------|-------|--------|
| Classic | `Colors.tierClassic` | `#78716C` |
| Silver | `Colors.tierSilver` | `#94A3B8` |
| Gold | `Colors.tierGold` | `#D97706` |
| Elite | `Colors.tierElite` | `#7C3AED` |

---

## Espacement

Basé sur une grille de 4px. `Spacing[4]` = 16px.

```
Spacing[1]  =  4px   Spacing[6]  = 24px
Spacing[2]  =  8px   Spacing[8]  = 32px
Spacing[3]  = 12px   Spacing[10] = 40px
Spacing[4]  = 16px   Spacing[12] = 48px
Spacing[5]  = 20px   Spacing[16] = 64px
```

---

## Typographie

| Token | Taille | Poids par défaut | Usage |
|-------|--------|-----------------|-------|
| `TextStyles.h1` | 32px | 900 | Titres page |
| `TextStyles.h3` | 22px | 800 | Sous-titres |
| `TextStyles.body` | 14px | 400 | Corps |
| `TextStyles.caption` | 11px | 500 | Méta, dates |

---

## Ombres

```ts
Shadow.sm   // élévation légère (cartes plates)
Shadow.md   // cartes standards
Shadow.lg   // modales, drawers
Shadow.primary  // { shadowColor: Colors.primary, ... }
Shadow.artisan  // { shadowColor: Colors.artisan, ... }
```

---

## Animations

```ts
Animation.duration.fast    // 150ms — feedback tactile
Animation.duration.normal  // 250ms — transitions
Animation.duration.slow    // 400ms — animations décoratives

Animation.spring.snappy   // press response
Animation.spring.normal   // navigation
Animation.spring.gentle   // révélation
```

---

## Import

```ts
import { Colors, Typography, Spacing, Radius, Shadow, Animation, TextStyles, Breakpoint } from '../../src/design/tokens';
import { Button, Card, Badge, ... } from '../../src/components/ui';
```
