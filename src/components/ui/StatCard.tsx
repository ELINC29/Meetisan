import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Radius, Shadow, Spacing } from '../../design/tokens';

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  accent?: string;
  style?: ViewStyle;
}

export function StatCard({ label, value, sub, icon, accent = Colors.primary, style }: StatCardProps) {
  return (
    <View style={[styles.card, style]}>
      {icon && (
        <View style={[styles.iconBox, { backgroundColor: accent + '18' }]}>
          {icon}
        </View>
      )}
      <Text style={[styles.value, { color: accent }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {sub && <Text style={styles.sub}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing[4],
    alignItems: 'center',
    gap: Spacing[1],
    ...Shadow.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[1],
  },
  value: {
    fontSize: Typography.size['6xl'],
    fontWeight: Typography.weight.black,
    letterSpacing: -1,
  },
  label: {
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  sub: {
    fontSize: Typography.size.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
});
