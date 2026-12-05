import React, { useRef } from 'react';
import { Animated, ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ViewStyle, TextStyle } from 'react-native';
import { LiquidColors, LiquidShadows, Spacing, Radius, Typography } from '../tokens';
import { FontFamilies } from '../fonts';

type LiquidButtonVariant = 'primary' | 'outline' | 'ghost' | 'gold';
type LiquidButtonSize = 'sm' | 'md' | 'lg';

interface LiquidButtonProps {
  label: string;
  onPress?: () => void;
  variant?: LiquidButtonVariant;
  size?: LiquidButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const VARIANT_MAP: Record<LiquidButtonVariant, { container: ViewStyle; text: TextStyle; shadow: object }> = {
  gold: {
    container: {
      backgroundColor: LiquidColors.gold,
      borderWidth: 1,
      borderColor: LiquidColors.goldLight,
    },
    text: { color: LiquidColors.forest },
    shadow: LiquidShadows.gold,
  },
  primary: {
    container: {
      backgroundColor: LiquidColors.primary,
      borderWidth: 1,
      borderColor: LiquidColors.primaryLight,
    },
    text: { color: LiquidColors.cream },
    shadow: LiquidShadows.card,
  },
  outline: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: LiquidColors.gold,
    },
    text: { color: LiquidColors.gold },
    shadow: {},
  },
  ghost: {
    container: {
      backgroundColor: 'transparent',
    },
    text: { color: LiquidColors.muted },
    shadow: {},
  },
};

const SIZE_MAP: Record<LiquidButtonSize, { container: ViewStyle; text: TextStyle }> = {
  sm: {
    container: { paddingHorizontal: Spacing[4], paddingVertical: Spacing[2], borderRadius: Radius.lg },
    text: { fontSize: Typography.size.base, fontFamily: FontFamilies.bodySemiBold },
  },
  md: {
    container: { paddingHorizontal: Spacing[5], paddingVertical: Spacing[3], borderRadius: Radius.xl },
    text: { fontSize: Typography.size.lg, fontFamily: FontFamilies.bodyBold },
  },
  lg: {
    container: { paddingHorizontal: Spacing[6], paddingVertical: Spacing[4], borderRadius: Radius['2xl'] },
    text: { fontSize: Typography.size.xl, fontFamily: FontFamilies.bodyExtraBold, letterSpacing: 0.3 },
  },
};

export function LiquidButton({
  label,
  onPress,
  variant = 'gold',
  size = 'lg',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  textStyle,
}: LiquidButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, tension: 300, friction: 15 }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 300, friction: 15 }).start();
  };

  const variantStyle = VARIANT_MAP[variant];
  const sizeStyle = SIZE_MAP[size];
  const isDisabled = disabled || loading;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, fullWidth && styles.fullWidth]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        activeOpacity={1}
        style={[
          styles.base,
          variantStyle.container,
          variantStyle.shadow,
          sizeStyle.container,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={variantStyle.text.color as string} size="small" />
        ) : (
          <View style={styles.content}>
            <Text style={[styles.text, variantStyle.text, sizeStyle.text, textStyle]}>{label}</Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fullWidth: { width: '100%' },
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing[2] },
  text: { textAlign: 'center' },
});
