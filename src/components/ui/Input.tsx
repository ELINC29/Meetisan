import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, ViewStyle, TextInputProps } from 'react-native';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../design/tokens';

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: ViewStyle;
  variant?: 'default' | 'filled';
}

export function Input({
  label,
  error,
  hint,
  icon,
  rightElement,
  containerStyle,
  variant = 'default',
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);

  const hasError = !!error;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputBox,
          variant === 'filled' && styles.inputBoxFilled,
          focused && styles.inputBoxFocused,
          hasError && styles.inputBoxError,
        ]}
      >
        {icon && <View style={styles.icon}>{icon}</View>}
        <TextInput
          style={[styles.input, !icon && styles.inputNoIcon]}
          placeholderTextColor={Colors.textDisabled}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...props}
        />
        {rightElement && <View style={styles.rightEl}>{rightElement}</View>}
      </View>
      {hasError && <Text style={styles.error}>{error}</Text>}
      {!hasError && hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing[2] },
  label: {
    fontSize: Typography.size.base,
    fontWeight: Typography.weight.bold,
    color: Colors.textPrimary,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    gap: Spacing[2],
    ...Shadow.sm,
  },
  inputBoxFilled: {
    backgroundColor: Colors.surfaceMuted,
    borderColor: 'transparent',
  },
  inputBoxFocused: {
    borderColor: Colors.primary,
    ...Shadow.primary,
  },
  inputBoxError: {
    borderColor: Colors.error,
  },
  icon: { justifyContent: 'center', alignItems: 'center', width: 20 },
  input: {
    flex: 1,
    fontSize: Typography.size.lg,
    color: Colors.textPrimary,
    fontWeight: Typography.weight.medium,
    paddingLeft: Spacing[2],
  },
  inputNoIcon: { paddingLeft: 0 },
  rightEl: { justifyContent: 'center', alignItems: 'center' },
  error: {
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
    color: Colors.error,
  },
  hint: {
    fontSize: Typography.size.sm,
    color: Colors.textTertiary,
  },
});
