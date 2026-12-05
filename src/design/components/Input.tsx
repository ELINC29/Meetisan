import React, { useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View, ViewStyle } from 'react-native';
import { LiquidColors, LiquidShadows, Radius, Spacing, Typography } from '../tokens';
import { FontFamilies } from '../fonts';

interface LiquidInputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  icon?: string;
  rightIcon?: string;
  onRightIconPress?: () => void;
  error?: string;
  style?: ViewStyle;
  dark?: boolean;
}

export function LiquidInput({
  label,
  value,
  onChangeText,
  icon,
  rightIcon,
  onRightIconPress,
  error,
  style,
  dark = false,
  ...rest
}: LiquidInputProps) {
  const [focused, setFocused] = useState(false);
  const borderAnim = useRef(new Animated.Value(0)).current;

  const handleFocus = () => {
    setFocused(true);
    Animated.timing(borderAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const handleBlur = () => {
    setFocused(false);
    Animated.timing(borderAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      dark ? LiquidColors.glassBorder : 'rgba(196,152,42,0.2)',
      LiquidColors.gold,
    ],
  });

  const textColor = dark ? LiquidColors.cream : LiquidColors.ink;
  const labelColor = dark ? LiquidColors.mutedLight : LiquidColors.muted;
  const placeholderColor = dark ? 'rgba(245,240,232,0.3)' : LiquidColors.mutedLight;
  const bgColor = dark ? 'rgba(10,61,46,0.4)' : LiquidColors.creamDark;

  return (
    <View style={[styles.wrapper, style]}>
      <Text style={[styles.label, { color: focused ? LiquidColors.gold : labelColor }]}>
        {label}
      </Text>
      <Animated.View
        style={[
          styles.inputRow,
          { backgroundColor: bgColor, borderColor },
          error && styles.inputError,
        ]}
      >
        {icon ? <Text style={styles.icon}>{icon}</Text> : null}
        <TextInput
          style={[styles.input, { color: textColor }]}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholderTextColor={placeholderColor}
          {...rest}
        />
        {rightIcon ? (
          <TouchableOpacity onPress={onRightIconPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.icon}>{rightIcon}</Text>
          </TouchableOpacity>
        ) : null}
      </Animated.View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing[1] + 2 },
  label: {
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodySemiBold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    gap: Spacing[2],
  },
  inputError: {
    borderColor: LiquidColors.error,
  },
  input: {
    flex: 1,
    fontSize: Typography.size.lg,
    fontFamily: FontFamilies.bodyRegular,
    paddingVertical: 0,
  },
  icon: { fontSize: 18 },
  errorText: {
    fontSize: Typography.size.sm,
    color: LiquidColors.error,
    fontFamily: FontFamilies.bodyMedium,
    marginTop: 2,
  },
});
