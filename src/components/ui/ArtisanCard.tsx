import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Image } from 'react-native';
import { Colors, Typography, Radius, Shadow, Spacing } from '../../design/tokens';
import { Badge } from './Badge';
import { Rating } from './Rating';

interface ArtisanCardProps {
  id: string;
  fullName: string;
  metier?: string;
  category?: string;
  city?: string;
  avatarUrl?: string | null;
  rating?: number;
  reviewCount?: number;
  isVerified?: boolean;
  verificationStatus?: string;
  isAvailable?: boolean;
  basePrice?: number | null;
  isBoosted?: boolean;
  onPress?: () => void;
}

function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function ArtisanCard({
  fullName,
  metier,
  category,
  city,
  avatarUrl,
  rating,
  reviewCount,
  isVerified,
  verificationStatus,
  isAvailable,
  basePrice,
  isBoosted,
  onPress,
}: ArtisanCardProps) {
  const verified = isVerified || verificationStatus === 'verified';

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.card}>
      {/* Avatar */}
      <View style={styles.avatarWrapper}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.initials}>{getInitials(fullName)}</Text>
          </View>
        )}
        {isAvailable && <View style={styles.onlineDot} />}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{fullName}</Text>
          {verified && <Text style={styles.verifiedIcon}>✓</Text>}
        </View>
        <Text style={styles.metier} numberOfLines={1}>{metier || category || 'Artisan'}</Text>
        {city && <Text style={styles.city} numberOfLines={1}>📍 {city}</Text>}
        {rating !== undefined && rating > 0 && (
          <Rating value={rating} count={reviewCount} size="sm" style={{ marginTop: Spacing[1] }} />
        )}
      </View>

      {/* Right */}
      <View style={styles.right}>
        {isBoosted && <Badge label="Sponsorisé" variant="gold" size="sm" style={{ marginBottom: Spacing[1] }} />}
        {basePrice && basePrice > 0 ? (
          <View style={styles.priceBox}>
            <Text style={styles.priceValue}>{basePrice.toLocaleString('fr-FR')}</Text>
            <Text style={styles.priceCurrency}>FCFA</Text>
          </View>
        ) : null}
        <View style={[styles.availBadge, isAvailable ? styles.availOn : styles.availOff]}>
          <Text style={[styles.availText, isAvailable ? styles.availTextOn : styles.availTextOff]}>
            {isAvailable ? 'Disponible' : 'Occupé'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing[4],
    gap: Spacing[3],
    ...Shadow.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  avatarWrapper: { position: 'relative' },
  avatar: { width: 56, height: 56, borderRadius: 28, resizeMode: 'cover' },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
  },
  initials: { fontSize: Typography.size.xl, fontWeight: Typography.weight.extrabold, color: Colors.primary },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.secondary,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  info: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing[1] },
  name: { fontSize: Typography.size.lg, fontWeight: Typography.weight.bold, color: Colors.textPrimary, flex: 1 },
  verifiedIcon: { fontSize: 12, color: Colors.secondary, fontWeight: Typography.weight.black },
  metier: { fontSize: Typography.size.base, color: Colors.textSecondary, fontWeight: Typography.weight.medium },
  city: { fontSize: Typography.size.sm, color: Colors.textTertiary, fontWeight: Typography.weight.medium },
  right: { alignItems: 'flex-end', gap: Spacing[1] },
  priceBox: { alignItems: 'flex-end' },
  priceValue: { fontSize: Typography.size.lg, fontWeight: Typography.weight.black, color: Colors.primary },
  priceCurrency: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: Typography.weight.semibold },
  availBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing[2], paddingVertical: 2 },
  availOn: { backgroundColor: Colors.secondarySubtle },
  availOff: { backgroundColor: Colors.gray100 },
  availText: { fontSize: Typography.size.xs, fontWeight: Typography.weight.bold },
  availTextOn: { color: Colors.secondary },
  availTextOff: { color: Colors.textTertiary },
});
