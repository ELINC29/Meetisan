import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { LiquidColors, LiquidShadows, Radius, Spacing } from '../tokens';

interface LiquidCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'cream' | 'dark' | 'outlined';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  style?: ViewStyle;
}

const PADDING_MAP = { none: 0, sm: Spacing[3], md: Spacing[4], lg: Spacing[6] };

export function LiquidCard({
  children,
  onPress,
  variant = 'cream',
  padding = 'md',
  style,
}: LiquidCardProps) {
  const containerStyle = [
    styles.base,
    styles[variant],
    { padding: PADDING_MAP[padding] },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={containerStyle}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={containerStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius['2xl'],
    overflow: 'hidden',
  },
  cream: {
    backgroundColor: LiquidColors.cream,
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    ...LiquidShadows.card,
  },
  dark: {
    backgroundColor: LiquidColors.primary,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    ...LiquidShadows.elevated,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: LiquidColors.goldBorder,
  },
});
