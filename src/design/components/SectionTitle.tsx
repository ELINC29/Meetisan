import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LiquidColors, Spacing, Typography } from '../tokens';
import { FontFamilies } from '../fonts';

interface SectionTitleProps {
  title: string;
  category?: string;
  dark?: boolean;
  style?: ViewStyle;
}

export function SectionTitle({ title, category, dark = false, style }: SectionTitleProps) {
  const titleColor = dark ? LiquidColors.cream : LiquidColors.ink;
  const catColor = dark ? LiquidColors.goldLight : LiquidColors.gold;

  return (
    <View style={[styles.wrapper, style]}>
      {category ? (
        <Text style={[styles.category, { color: catColor }]}>{category}</Text>
      ) : null}
      <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
      <View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing[1],
    marginBottom: Spacing[3],
  },
  category: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: Typography.size['6xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -0.5,
    lineHeight: Typography.size['6xl'] * 1.1,
  },
  rule: {
    width: 32,
    height: 2,
    backgroundColor: LiquidColors.gold,
    borderRadius: 1,
    marginTop: Spacing[1],
  },
});
