import React from 'react';
import { Image, ImageStyle, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LiquidColors, Radius, Typography } from '../tokens';
import { FontFamilies } from '../fonts';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface LiquidAvatarProps {
  name?: string | null;
  uri?: string | null;
  size?: AvatarSize;
  style?: ImageStyle | ViewStyle;
  dark?: boolean;
}

const SIZE_MAP: Record<AvatarSize, { wh: number; fontSize: number; borderRadius: number }> = {
  sm: { wh: 36, fontSize: Typography.size.sm, borderRadius: Radius.md },
  md: { wh: 48, fontSize: Typography.size['2xl'], borderRadius: Radius.lg },
  lg: { wh: 64, fontSize: Typography.size['4xl'], borderRadius: Radius.xl },
  xl: { wh: 80, fontSize: Typography.size['6xl'], borderRadius: Radius['2xl'] },
};

function getInitials(name?: string | null) {
  if (!name) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return (parts[0][0] ?? '').toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function LiquidAvatar({ name, uri, size = 'md', style, dark = false }: LiquidAvatarProps) {
  const { wh, fontSize, borderRadius } = SIZE_MAP[size];
  const bgColor = dark ? LiquidColors.primaryLight : LiquidColors.creamDark;
  const textColor = dark ? LiquidColors.goldLight : LiquidColors.primary;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[{ width: wh, height: wh, borderRadius }, styles.border, style as ImageStyle]}
      />
    );
  }

  return (
    <View
      style={[
        { width: wh, height: wh, borderRadius, backgroundColor: bgColor },
        styles.placeholder,
        styles.border,
        style as ViewStyle,
      ]}
    >
      <Text style={[{ fontSize, color: textColor }, styles.initials]}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  border: {
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FontFamilies.displayBold,
    letterSpacing: 0.5,
  },
});
