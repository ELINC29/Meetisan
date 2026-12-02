import React from 'react';
import { Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Radius } from '../../design/tokens';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: AvatarSize;
  verified?: boolean;
  style?: ViewStyle;
}

const SIZE_MAP: Record<AvatarSize, { wh: number; fontSize: number; badge: number }> = {
  xs: { wh: 28, fontSize: Typography.size.xs, badge: 8 },
  sm: { wh: 36, fontSize: Typography.size.sm, badge: 10 },
  md: { wh: 44, fontSize: Typography.size.base, badge: 12 },
  lg: { wh: 56, fontSize: Typography.size.xl, badge: 14 },
  xl: { wh: 72, fontSize: Typography.size['3xl'], badge: 16 },
  '2xl': { wh: 96, fontSize: Typography.size['5xl'], badge: 20 },
};

function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function Avatar({ uri, name, size = 'md', verified = false, style }: AvatarProps) {
  const { wh, fontSize, badge } = SIZE_MAP[size];
  const initials = getInitials(name);

  return (
    <View style={[{ width: wh, height: wh }, style]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[styles.image, { width: wh, height: wh, borderRadius: wh / 2 }]}
        />
      ) : (
        <View style={[styles.placeholder, { width: wh, height: wh, borderRadius: wh / 2 }]}>
          <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
        </View>
      )}
      {verified && (
        <View style={[styles.badge, { width: badge, height: badge, borderRadius: badge / 2, bottom: 1, right: 1 }]}>
          <Text style={{ fontSize: badge * 0.6, lineHeight: badge }}>✓</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { resizeMode: 'cover' },
  placeholder: {
    backgroundColor: Colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
  },
  initials: {
    color: Colors.primary,
    fontWeight: Typography.weight.extrabold,
  },
  badge: {
    position: 'absolute',
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
});
