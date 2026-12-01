import React, { useRef } from 'react';
import { Animated, ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ViewStyle, TextStyle } from 'react-native';
import { Colors, Typography, Radius, Shadow, Spacing } from '../../design/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'artisan' | 'emerald';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const VARIANT_STYLES: Record<ButtonVariant, { container: ViewStyle; text: TextStyle; shadow: object }> = {
  primary: {
    container: { backgroundColor: Colors.primary },
    text: { color: Colors.textInverse },
    shadow: Shadow.primary,
  },
  secondary: {
    container: { backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.primary },
    text: { color: Colors.primary },
    shadow: Shadow.sm,
  },
  ghost: {
    container: { backgroundColor: 'transparent' },
    text: { color: Colors.primary },
    shadow: {},
  },
  danger: {
    container: { backgroundColor: Colors.error },
    text: { color: Colors.textInverse },
    shadow: { shadowColor: Colors.error, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  },
  artisan: {
    container: { backgroundColor: Colors.artisan },
    text: { color: Colors.textInverse },
    shadow: Shadow.artisan,
  },
  emerald: {
    container: { backgroundColor: Colors.secondary },
    text: { color: Colors.textInverse },
    shadow: Shadow.emerald,
  },
};

const SIZE_STYLES: Record<ButtonSize, { container: ViewStyle; text: TextStyle; iconSize: number }> = {
  sm: {
    container: { paddingHorizontal: Spacing[4], paddingVertical: Spacing[2], borderRadius: Radius.lg },
    text: { fontSize: Typography.size.base, fontWeight: Typography.weight.bold },
    iconSize: 16,
  },
  md: {
    container: { paddingHorizontal: Spacing[5], paddingVertical: Spacing[3], borderRadius: Radius.xl },
    text: { fontSize: Typography.size.lg, fontWeight: Typography.weight.extrabold },
    iconSize: 18,
  },
  lg: {
    container: { paddingHorizontal: Spacing[6], paddingVertical: Spacing[4], borderRadius: Radius['2xl'] },
    text: { fontSize: Typography.size.xl, fontWeight: Typography.weight.extrabold, letterSpacing: 0.3 },
    iconSize: 20,
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  fullWidth = true,
  style,
  textStyle,
}: ButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, ...{ tension: 300, friction: 15 } }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, ...{ tension: 300, friction: 15 } }).start();
  };

  const variantStyle = VARIANT_STYLES[variant];
  const sizeStyle = SIZE_STYLES[size];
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
            {icon && iconPosition === 'left' && <View style={styles.iconLeft}>{icon}</View>}
            <Text style={[styles.text, variantStyle.text, sizeStyle.text, textStyle]}>{label}</Text>
            {icon && iconPosition === 'right' && <View style={styles.iconRight}>{icon}</View>}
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
  iconLeft: {},
  iconRight: {},
});
