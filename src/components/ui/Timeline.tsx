import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../../design/tokens';

export type TimelineEvent = {
  id: string;
  label: string;
  description?: string;
  date?: string;
  status: 'completed' | 'active' | 'pending' | 'cancelled';
  icon?: string;
};

interface TimelineProps {
  events: TimelineEvent[];
  style?: ViewStyle;
}

const STATUS_COLORS: Record<TimelineEvent['status'], { dot: string; line: string; label: string }> = {
  completed: { dot: Colors.secondary, line: Colors.secondarySubtle, label: Colors.secondary },
  active: { dot: Colors.primary, line: Colors.primarySubtle, label: Colors.primary },
  pending: { dot: Colors.border, line: Colors.borderLight, label: Colors.textDisabled },
  cancelled: { dot: Colors.error, line: Colors.errorLight, label: Colors.error },
};

export function Timeline({ events, style }: TimelineProps) {
  return (
    <View style={[styles.container, style]}>
      {events.map((event, index) => {
        const isLast = index === events.length - 1;
        const colors = STATUS_COLORS[event.status];
        return (
          <View key={event.id} style={styles.row}>
            {/* Dot + line */}
            <View style={styles.lineCol}>
              <View style={[styles.dot, { backgroundColor: colors.dot }]}>
                {event.icon ? (
                  <Text style={{ fontSize: 10 }}>{event.icon}</Text>
                ) : event.status === 'completed' ? (
                  <Text style={styles.checkmark}>✓</Text>
                ) : null}
              </View>
              {!isLast && <View style={[styles.line, { backgroundColor: colors.line }]} />}
            </View>

            {/* Content */}
            <View style={[styles.content, !isLast && styles.contentSpaced]}>
              <Text style={[styles.label, { color: colors.label }]}>{event.label}</Text>
              {event.description && (
                <Text style={styles.description}>{event.description}</Text>
              )}
              {event.date && (
                <Text style={styles.date}>{event.date}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  row: { flexDirection: 'row', gap: Spacing[3] },
  lineCol: { alignItems: 'center', width: 24 },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: Colors.textInverse,
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.black,
  },
  line: { flex: 1, width: 2, minHeight: Spacing[6] },
  content: { flex: 1, paddingBottom: Spacing[2] },
  contentSpaced: { paddingBottom: Spacing[5] },
  label: {
    fontSize: Typography.size.base,
    fontWeight: Typography.weight.bold,
  },
  description: {
    fontSize: Typography.size.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  date: {
    fontSize: Typography.size.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
});
