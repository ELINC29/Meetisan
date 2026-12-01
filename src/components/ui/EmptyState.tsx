import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../../design/tokens';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
  style?: ViewStyle;
  variant?: 'default' | 'compact';
}

export function EmptyState({ icon = '🔍', title, description, action, style, variant = 'default' }: EmptyStateProps) {
  const isCompact = variant === 'compact';
  return (
    <View style={[styles.container, isCompact && styles.compact, style]}>
      <View style={[styles.iconBox, isCompact && styles.iconBoxCompact]}>
        <Text style={[styles.icon, isCompact && styles.iconCompact]}>{icon}</Text>
      </View>
      <Text style={[styles.title, isCompact && styles.titleCompact]}>{title}</Text>
      {description && <Text style={[styles.desc, isCompact && styles.descCompact]}>{description}</Text>}
      {action && (
        <Button
          label={action.label}
          onPress={action.onPress}
          variant="secondary"
          size="md"
          fullWidth={false}
          style={{ marginTop: Spacing[4] }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing[8],
    gap: Spacing[3],
  },
  compact: { padding: Spacing[6], gap: Spacing[2] },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: Radius['2xl'],
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[2],
  },
  iconBoxCompact: { width: 56, height: 56 },
  icon: { fontSize: 36 },
  iconCompact: { fontSize: 24 },
  title: {
    fontSize: Typography.size['2xl'],
    fontWeight: Typography.weight.extrabold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  titleCompact: { fontSize: Typography.size.xl },
  desc: {
    fontSize: Typography.size.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.6,
    maxWidth: 280,
  },
  descCompact: { fontSize: Typography.size.base, maxWidth: 220 },
});
