import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../../design/tokens';

type StatusType = 'pending' | 'active' | 'completed' | 'cancelled' | 'error' | 'info' | 'warning';

interface StatusIndicatorProps {
  status: StatusType | string;
  label?: string;
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

const STATUS_MAP: Record<string, { color: string; bg: string; label: string }> = {
  // Réservations
  pending: { color: Colors.warning, bg: Colors.warningLight, label: 'En attente' },
  confirmed: { color: Colors.info, bg: Colors.infoLight, label: 'Confirmé' },
  in_progress: { color: Colors.primary, bg: Colors.primarySubtle, label: 'En cours' },
  completed: { color: Colors.success, bg: Colors.successLight, label: 'Terminé' },
  cancelled: { color: Colors.error, bg: Colors.errorLight, label: 'Annulé' },
  disputed: { color: Colors.error, bg: Colors.errorLight, label: 'Litige' },

  // Abonnements
  active: { color: Colors.success, bg: Colors.successLight, label: 'Actif' },
  trialing: { color: Colors.info, bg: Colors.infoLight, label: 'Essai' },
  expired: { color: Colors.error, bg: Colors.errorLight, label: 'Expiré' },
  past_due: { color: Colors.warning, bg: Colors.warningLight, label: 'Retard' },
  grace_period: { color: Colors.warning, bg: Colors.warningLight, label: 'Délai de grâce' },
  suspended: { color: Colors.error, bg: Colors.errorLight, label: 'Suspendu' },

  // Paiements
  succeeded: { color: Colors.success, bg: Colors.successLight, label: 'Validé' },
  failed: { color: Colors.error, bg: Colors.errorLight, label: 'Échoué' },
  initiated: { color: Colors.info, bg: Colors.infoLight, label: 'Initié' },
  refunded: { color: Colors.warning, bg: Colors.warningLight, label: 'Remboursé' },

  // Vérification
  verified: { color: Colors.success, bg: Colors.successLight, label: 'Vérifié' },
  rejected: { color: Colors.error, bg: Colors.errorLight, label: 'Rejeté' },

  // Défaut
  error: { color: Colors.error, bg: Colors.errorLight, label: 'Erreur' },
  info: { color: Colors.info, bg: Colors.infoLight, label: 'Info' },
  warning: { color: Colors.warning, bg: Colors.warningLight, label: 'Attention' },
};

export function StatusIndicator({ status, label, size = 'md', style }: StatusIndicatorProps) {
  const mapping = STATUS_MAP[status] ?? { color: Colors.textTertiary, bg: Colors.gray100, label: status };
  const displayLabel = label ?? mapping.label;

  return (
    <View
      style={[
        styles.base,
        size === 'sm' && styles.small,
        { backgroundColor: mapping.bg },
        style,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: mapping.color }]} />
      <Text style={[styles.text, size === 'sm' && styles.textSm, { color: mapping.color }]}>
        {displayLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[1],
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1],
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  small: { paddingHorizontal: Spacing[2], paddingVertical: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontSize: Typography.size.sm, fontWeight: Typography.weight.bold },
  textSm: { fontSize: Typography.size.xs },
});
