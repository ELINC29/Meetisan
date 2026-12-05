import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { LiquidColors, LiquidShadows, Radius, Spacing } from '../tokens';

// expo-blur BlurView is used on iOS for the frosted-glass effect.
// On Android/Web a dark overlay approximates it.
let BlurView: React.ComponentType<{ intensity?: number; tint?: string; style?: ViewStyle; children?: React.ReactNode }> | null = null;
try {
  BlurView = require('expo-blur').BlurView;
} catch {
  BlurView = null;
}

interface GlassCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  intensity?: number;
  style?: ViewStyle;
  innerStyle?: ViewStyle;
}

export function GlassCard({
  children,
  onPress,
  intensity = 20,
  style,
  innerStyle,
}: GlassCardProps) {
  const isIOS = Platform.OS === 'ios';
  const hasBlur = BlurView !== null && isIOS;

  const containerStyle = [styles.base, style];
  const innerContainer = [styles.inner, innerStyle];

  const content = (
    <View style={innerContainer}>{children}</View>
  );

  const wrapper = hasBlur && BlurView ? (
    <BlurView intensity={intensity} tint="dark" style={styles.blur}>
      {content}
    </BlurView>
  ) : (
    <View style={styles.fallback}>{content}</View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={containerStyle}>
        {wrapper}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyle}>{wrapper}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius['2xl'],
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    ...LiquidShadows.elevated,
  },
  blur: {
    flex: 1,
  },
  fallback: {
    backgroundColor: LiquidColors.glass,
    flex: 1,
  },
  inner: {
    padding: Spacing[5],
  },
});
