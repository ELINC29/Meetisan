// MEETISAN Design Tokens — Mission 013 + Liquid Glass Cinema Grade (016)
// Direction artistique : moderne, africaine contemporaine, premium, chaleureuse

export const Colors = {
  // ── Marque principale (orange Meetisan)
  primary: '#E8500A',
  primaryDark: '#C43D05',
  primaryLight: '#FF6B2B',
  primarySubtle: '#FFF3EC',
  primaryBorder: '#E8500A40',

  // ── Artisan (brun profond)
  artisan: '#1C0A00',
  artisanMedium: '#3D1C00',
  artisanLight: '#6B3A1F',
  artisanSubtle: '#FFF8F0',

  // ── Émeraude (confiance, nature, qualité)
  secondary: '#059669',
  secondaryDark: '#047857',
  secondaryLight: '#10B981',
  secondarySubtle: '#ECFDF5',

  // ── Ambre (récompenses, chaleur)
  accent: '#D97706',
  accentDark: '#B45309',
  accentLight: '#F59E0B',
  accentSubtle: '#FFFBEB',

  // ── Surfaces et fonds
  background: '#FFF8F0',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFCF9',
  surfaceMuted: '#FAF5F0',

  // ── Bordures
  border: '#EBD9CF',
  borderLight: '#F5EDE8',
  borderFocus: '#E8500A',

  // ── Textes
  textPrimary: '#1C1412',
  textSecondary: '#7B6F6A',
  textTertiary: '#9B8E88',
  textDisabled: '#C4B5AF',
  textInverse: '#FFFFFF',
  textLink: '#E8500A',

  // ── Sémantiques
  success: '#059669',
  successLight: '#D1FAE5',
  error: '#DC2626',
  errorLight: '#FEE2E2',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  info: '#2563EB',
  infoLight: '#DBEAFE',

  // ── Neutres
  gray50: '#FAFAFA',
  gray100: '#F5F5F5',
  gray200: '#E5E5E5',
  gray300: '#D4D4D4',
  gray400: '#A3A3A3',
  gray500: '#737373',
  gray600: '#525252',
  gray700: '#404040',
  gray800: '#262626',
  gray900: '#171717',

  // ── Overlay
  overlay: 'rgba(28, 20, 18, 0.5)',
  overlayLight: 'rgba(28, 20, 18, 0.1)',

  // ── Badges de niveau (fidélité)
  tierClassic: '#78716C',
  tierSilver: '#94A3B8',
  tierGold: '#D97706',
  tierElite: '#7C3AED',
} as const;

export const Typography = {
  // Tailles
  size: {
    xs: 11,
    sm: 12,
    base: 13,
    md: 14,
    lg: 15,
    xl: 16,
    '2xl': 18,
    '3xl': 20,
    '4xl': 22,
    '5xl': 24,
    '6xl': 28,
    '7xl': 32,
    '8xl': 36,
    '9xl': 40,
  },
  // Poids
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
    black: '900' as const,
  },
  // Hauteurs de ligne
  lineHeight: {
    tight: 1.2,
    snug: 1.35,
    normal: 1.5,
    relaxed: 1.65,
    loose: 1.8,
  },
  // Espacement lettres
  tracking: {
    tighter: -0.8,
    tight: -0.4,
    normal: 0,
    wide: 0.4,
    wider: 0.8,
    widest: 1.6,
  },
} as const;

export const Spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
  20: 80,
  24: 96,
} as const;

export const Radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
} as const;

export const Shadow = {
  sm: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
  primary: {
    shadowColor: '#E8500A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  artisan: {
    shadowColor: '#1C0A00',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  emerald: {
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

export const Animation = {
  duration: {
    instant: 0,
    fast: 150,
    normal: 250,
    slow: 400,
    slower: 600,
  },
  spring: {
    gentle: { tension: 120, friction: 14 },
    normal: { tension: 180, friction: 12 },
    snappy: { tension: 300, friction: 15 },
  },
} as const;

export const Breakpoint = {
  sm: 375,
  md: 414,
  lg: 768,
  xl: 1024,
} as const;

// ── Liquid Glass Cinema Grade — palette inspirée du site vitrine MEETISAN
export const LiquidColors = {
  forest: '#061a10',
  primary: '#0a3d2e',
  primaryLight: '#14573f',
  gold: '#c4982a',
  goldLight: '#e8c97a',
  goldDim: 'rgba(196,152,42,0.3)',
  goldBorder: 'rgba(196,152,42,0.22)',
  cream: '#f5f0e8',
  creamDark: '#ede5d4',
  ink: '#1a2e1a',
  inkLight: '#2d4a2d',
  muted: '#6b7c6b',
  mutedLight: '#8fa08f',
  separator: 'rgba(10,61,46,0.12)',
  error: '#c0392b',
  success: '#27ae60',
  glass: 'rgba(10,61,46,0.55)',
  glassLight: 'rgba(10,61,46,0.35)',
  glassBorder: 'rgba(196,152,42,0.22)',
  glassHighlight: 'rgba(245,240,232,0.06)',
  creamOverlay: 'rgba(245,240,232,0.95)',
  white: '#ffffff',
} as const;

export const LiquidShadows = {
  card: {
    shadowColor: '#0a3d2e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  gold: {
    shadowColor: '#c4982a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  elevated: {
    shadowColor: '#061a10',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
  goldGlow: {
    shadowColor: '#c4982a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const LiquidTypography = {
  display: 'serif',
  body: 'System',
  displayFamily: 'CormorantGaramond-Regular',
  displayMediumFamily: 'CormorantGaramond-Medium',
  displayBoldFamily: 'CormorantGaramond-Bold',
  displayItalicFamily: 'CormorantGaramond-Italic',
  bodyFamily: 'Inter_400Regular',
  bodyMediumFamily: 'Inter_500Medium',
  bodySemiBoldFamily: 'Inter_600SemiBold',
  bodyBoldFamily: 'Inter_700Bold',
  bodyExtraBoldFamily: 'Inter_800ExtraBold',
} as const;

// Helpers de style typographiques courants
export const TextStyles = {
  h1: { fontSize: Typography.size['7xl'], fontWeight: Typography.weight.black, letterSpacing: Typography.tracking.tight, color: Colors.textPrimary },
  h2: { fontSize: Typography.size['6xl'], fontWeight: Typography.weight.black, letterSpacing: Typography.tracking.tight, color: Colors.textPrimary },
  h3: { fontSize: Typography.size['5xl'], fontWeight: Typography.weight.extrabold, color: Colors.textPrimary },
  h4: { fontSize: Typography.size['4xl'], fontWeight: Typography.weight.bold, color: Colors.textPrimary },
  h5: { fontSize: Typography.size['3xl'], fontWeight: Typography.weight.bold, color: Colors.textPrimary },
  h6: { fontSize: Typography.size['2xl'], fontWeight: Typography.weight.semibold, color: Colors.textPrimary },
  bodyLg: { fontSize: Typography.size.lg, fontWeight: Typography.weight.regular, color: Colors.textSecondary },
  body: { fontSize: Typography.size.md, fontWeight: Typography.weight.regular, color: Colors.textSecondary },
  bodySm: { fontSize: Typography.size.base, fontWeight: Typography.weight.regular, color: Colors.textSecondary },
  label: { fontSize: Typography.size.base, fontWeight: Typography.weight.bold, color: Colors.textPrimary },
  caption: { fontSize: Typography.size.sm, fontWeight: Typography.weight.medium, color: Colors.textTertiary },
  overline: { fontSize: Typography.size.xs, fontWeight: Typography.weight.extrabold, letterSpacing: Typography.tracking.widest, textTransform: 'uppercase' as const, color: Colors.textTertiary },
} as const;
