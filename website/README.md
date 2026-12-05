# MEETISAN — Site Vitrine Marketing

**Liquid Glass Design System · MEEKY'S TECH · 2026**

Site vitrine marketing de la plateforme MEETISAN — mise en relation clients/artisans en Côte d'Ivoire.

---

## Stack

- HTML5 sémantique + CSS3 + JS vanilla (zero dépendance)
- Polices : [Manrope](https://fonts.google.com/specimen/Manrope) (titres) + [Inter](https://fonts.google.com/specimen/Inter) (corps) — Google Fonts
- Illustrations : SVG inline, aucun asset externe

## Structure

```
website/
  index.html          ← page principale (10 sections)
  css/
    design-system.css ← tokens CSS + classes utilitaires Liquid Glass
    main.css          ← reset, typographie, utilitaires globaux
    components.css    ← composants (navbar, hero, services, timeline…)
    animations.css    ← keyframes + classes d'animation
  js/
    main.js           ← interactions (scroll, menu mobile, FAQ, reveal)
  assets/
    icons/            ← réservé aux SVG supplémentaires
  README.md           ← ce fichier
```

---

## Design System — Liquid Glass

### Palette

| Token CSS                | Valeur    | Usage                            |
|--------------------------|-----------|----------------------------------|
| `--color-primary`        | `#064E3B` | Couleur principale               |
| `--color-primary-dark`   | `#073D38` | Titres premium                   |
| `--color-accent`         | `#10B981` | Interactions, CTAs               |
| `--color-accent-light`   | `#D1FAE5` | Surfaces, badges                 |
| `--color-sage`           | `#A8C9BA` | Éléments secondaires             |
| `--color-bg`             | `#F7FAF8` | Fond principal                   |
| `--color-white`          | `#FFFFFF` | Surfaces                         |
| `--color-gold`           | `#E89B36` | Accents ivoiriens (parcimonie)   |
| `--color-text`           | `#102420` | Texte principal                  |
| `--color-text-muted`     | `#64748B` | Texte secondaire                 |

### Classes utilitaires Liquid Glass

```css
/* Surface translucide claire */
.glass-surface { ... }

/* Surface translucide sombre (sections vertes) */
.glass-surface-dark { ... }

/* Hover effect : translateY(-3px) + ombre */
.glass-interactive { ... }
```

### Typographie (clamp responsive)

| Token          | Mobile → Desktop        |
|----------------|-------------------------|
| `--text-xs`    | 0.75rem → 0.8125rem     |
| `--text-sm`    | 0.875rem → 0.9375rem    |
| `--text-base`  | 1rem → 1.0625rem        |
| `--text-lg`    | 1.125rem → 1.25rem      |
| `--text-xl`    | 1.25rem → 1.5rem        |
| `--text-2xl`   | 1.5rem → 2rem           |
| `--text-3xl`   | 1.75rem → 2.5rem        |
| `--text-4xl`   | 2rem → 3.5rem           |
| `--text-5xl`   | 2.5rem → 4.5rem         |

### Boutons

```html
<!-- Primaire -->
<a href="#" class="btn btn-primary">Trouver un artisan</a>

<!-- Outline sombre -->
<a href="#" class="btn btn-outline">Découvrir</a>

<!-- Outline clair (sur fond foncé) -->
<a href="#" class="btn btn-outline-light">En savoir plus</a>

<!-- Grand -->
<a href="#" class="btn btn-primary btn-lg">CTA principal</a>
```

### Scroll-reveal

Ajouter `.reveal` à tout élément à animer à l'entrée viewport :

```html
<div class="reveal">...</div>
```

Délai en cascade avec `.stagger` sur le parent (les enfants reçoivent `--i` automatiquement via JS).

---

## Sections (index.html)

| # | Section             | Ancre                     |
|---|---------------------|---------------------------|
| 1 | GlassNavbar         | (sticky header)           |
| 2 | Hero                | `#accueil`                |
| 3 | Services            | `#services`               |
| 4 | Pourquoi MEETISAN   | `#a-propos`               |
| 5 | Comment ça marche   | `#comment-ca-marche`      |
| 6 | Pour les artisans   | `#artisans`               |
| 7 | Application mobile  | `#application`            |
| 8 | Témoignages         | (sans ancre)              |
| 9 | FAQ                 | `#contact`                |
|10 | Footer              | (footer)                  |

---

## Responsive

| Breakpoint | Comportement                                    |
|------------|-------------------------------------------------|
| 320–375px  | Mobile S — tout en colonne simple               |
| 768px      | Menu hamburger, grilles 1 colonne               |
| 1024px     | Menu desktop, grilles 2 colonnes                |
| 1440px+    | Layout large max-width 1240px                   |

---

## Accessibilité

- Structure HTML sémantique (`header`, `nav`, `main`, `section`, `article`, `footer`)
- `aria-label`, `aria-expanded`, `aria-controls`, `role="list"` sur les composants interactifs
- Focus visible sur tous les éléments interactifs
- `prefers-reduced-motion` respecté (animations désactivées)
- Icônes SVG décoratives marquées `aria-hidden="true"`
- Contrastes WCAG AA maintenus

---

## Performances

- Zero dépendance JavaScript externe
- Polices Google Fonts en `display=swap`
- Animations via CSS (GPU-accelerated `transform`, `opacity`)
- Intersection Observer pour le lazy-reveal
- CSS `backdrop-filter` avec fallback `background` opaque

---

## Développement

Ouvrir `website/index.html` directement dans un navigateur (file://) ou servir avec n'importe quel serveur statique :

```bash
# Python
python -m http.server 8000 --directory website

# Node.js (npx)
npx serve website
```

---

*MEETISAN — Une solution développée par MEEKY'S TECH*
