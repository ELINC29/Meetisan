import React from 'react';
import { StyleSheet, Text, View, ViewStyle, TextStyle } from 'react-native';
import { LiquidColors, Radius, Spacing, Typography } from '../tokens';
import { FontFamilies } from '../fonts';

type BadgeVariant = 'gold' | 'green' | 'muted' | 'error' | 'success';

interface LiquidBadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  gold: {
    bg: 'rgba(196,152,42,0.15)',
    text: LiquidColors.gold,
    border: 'rgba(196,152,42,0.3)',
  },
  green: {
    bg: 'rgba(10,61,46,0.12)',
    text: LiquidColors.primary,
    border: 'rgba(10,61,46,0.2)',
  },
  muted: {
    bg: 'rgba(107,124,107,0.1)',
    text: LiquidColors.muted,
    border: 'rgba(107,124,107,0.2)',
  },
  error: {
    bg: 'rgba(192,57,43,0.1)',
    text: LiquidColors.error,
    border: 'rgba(192,57,43,0.2)',
  },
  success: {
    bg: 'rgba(39,174,96,0.1)',
    text: LiquidColors.success,
    border: 'rgba(39,174,96,0.2)',
  },
};

export function LiquidBadge({ label, variant = 'gold', style, textStyle }: LiquidBadgeProps) {
  const v = VARIANT_STYLES[variant];
  return (
    <View style={[styles.base, { backgroundColor: v.bg, borderColor: v.border }, style]}>
      <Text style={[styles.text, { color: v.text }, textStyle]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1],
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
