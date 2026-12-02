import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radius } from '../../design/tokens';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({ width = '100%', height = 16, borderRadius = Radius.sm, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.base,
        { width: width as number, height, borderRadius, opacity },
        style,
      ]}
    />
  );
}

export function ArtisanCardSkeleton() {
  return (
    <View style={skeletonStyles.card}>
      <Skeleton width={56} height={56} borderRadius={28} />
      <View style={skeletonStyles.content}>
        <Skeleton height={14} width="60%" />
        <Skeleton height={11} width="40%" style={{ marginTop: 6 }} />
        <Skeleton height={11} width="80%" style={{ marginTop: 4 }} />
      </View>
    </View>
  );
}

export function HomeSkeletons() {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: 3 }).map((_, i) => <ArtisanCardSkeleton key={i} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: Colors.borderLight },
});

const skeletonStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 12,
    alignItems: 'center',
  },
  content: { flex: 1, gap: 4 },
});
