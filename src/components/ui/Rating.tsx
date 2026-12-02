import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing } from '../../design/tokens';

interface RatingProps {
  value: number;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  showCount?: boolean;
  style?: ViewStyle;
}

export function Rating({ value, count, size = 'md', showCount = true, style }: RatingProps) {
  const starSize = size === 'sm' ? 11 : size === 'md' ? 13 : 16;
  const fontSize = size === 'sm' ? Typography.size.sm : size === 'md' ? Typography.size.base : Typography.size.lg;
  const countSize = size === 'sm' ? Typography.size.xs : Typography.size.sm;

  const stars = Array.from({ length: 5 }, (_, i) => {
    if (i + 1 <= Math.floor(value)) return '★';
    if (i < value) return '½';
    return '☆';
  });

  return (
    <View style={[styles.row, style]}>
      <View style={styles.stars}>
        {stars.map((star, i) => (
          <Text key={i} style={{ fontSize: starSize, color: star === '☆' ? Colors.border : Colors.accent, lineHeight: starSize * 1.3 }}>
            {star === '½' ? '★' : star}
          </Text>
        ))}
      </View>
      <Text style={[styles.value, { fontSize }]}>{value.toFixed(1)}</Text>
      {showCount && count !== undefined && (
        <Text style={[styles.count, { fontSize: countSize }]}>({count})</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing[1] },
  stars: { flexDirection: 'row', gap: 1 },
  value: { fontWeight: Typography.weight.extrabold, color: Colors.textPrimary },
  count: { color: Colors.textTertiary, fontWeight: Typography.weight.medium },
});
