import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Colors, Radius, Shadow, Spacing } from '../../design/tokens';

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'default' | 'elevated' | 'outlined' | 'muted';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  style?: ViewStyle;
}

const PADDING_MAP = { none: 0, sm: Spacing[3], md: Spacing[4], lg: Spacing[6] };

export function Card({ children, onPress, variant = 'default', padding = 'md', style }: CardProps) {
  const containerStyle = [
    styles.base,
    styles[variant],
    { padding: PADDING_MAP[padding] },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={containerStyle}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={containerStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  default: {
    backgroundColor: Colors.surface,
    ...Shadow.md,
  },
  elevated: {
    backgroundColor: Colors.surface,
    ...Shadow.lg,
  },
  outlined: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  muted: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
});
