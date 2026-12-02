import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Radius, Spacing } from '../../design/tokens';

type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'artisan' | 'emerald' | 'gold' | 'silver' | 'elite';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  style?: ViewStyle;
}

const VARIANT_MAP: Record<BadgeVariant, { bg: string; text: string; border?: string }> = {
  default: { bg: Colors.gray100, text: Colors.textSecondary },
  primary: { bg: Colors.primarySubtle, text: Colors.primary, border: Colors.primaryBorder },
  success: { bg: Colors.successLight, text: Colors.success },
  warning: { bg: Colors.warningLight, text: Colors.warning },
  danger: { bg: Colors.errorLight, text: Colors.error },
  info: { bg: Colors.infoLight, text: Colors.info },
  neutral: { bg: Colors.gray100, text: Colors.gray600 },
  artisan: { bg: Colors.artisanSubtle, text: Colors.artisan },
  emerald: { bg: Colors.secondarySubtle, text: Colors.secondary },
  gold: { bg: Colors.accentSubtle, text: Colors.accent },
  silver: { bg: '#F1F5F9', text: Colors.tierSilver },
  elite: { bg: '#F5F3FF', text: Colors.tierElite },
};

export function Badge({ label, variant = 'default', size = 'md', dot = false, style }: BadgeProps) {
  const v = VARIANT_MAP[variant];
  return (
    <View
      style={[
        styles.base,
        size === 'sm' && styles.sm,
        { backgroundColor: v.bg, borderColor: v.border ?? 'transparent', borderWidth: v.border ? 1 : 0 },
        style,
      ]}
    >
      {dot && <View style={[styles.dot, { backgroundColor: v.text }]} />}
      <Text style={[styles.text, size === 'sm' && styles.textSm, { color: v.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[1],
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1],
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  sm: { paddingHorizontal: Spacing[2], paddingVertical: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontSize: Typography.size.sm, fontWeight: Typography.weight.bold },
  textSm: { fontSize: Typography.size.xs },
});
