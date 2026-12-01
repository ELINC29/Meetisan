import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../../design/tokens';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}

interface StepperProps {
  steps: StepItem[];
  currentStep: number; // 0-indexed
  onStepPress?: (index: number) => void;
  style?: ViewStyle;
}

export function Stepper({ steps, currentStep, onStepPress, style }: StepperProps) {
  return (
    <View style={[styles.container, style]}>
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isActive = index === currentStep;
        const isLast = index === steps.length - 1;

        return (
          <View key={step.id} style={styles.stepRow}>
            <TouchableOpacity
              style={styles.stepItem}
              onPress={() => onStepPress?.(index)}
              disabled={!onStepPress}
              activeOpacity={0.7}
            >
              {/* Circle */}
              <View
                style={[
                  styles.circle,
                  isCompleted && styles.circleCompleted,
                  isActive && styles.circleActive,
                ]}
              >
                {isCompleted ? (
                  <Text style={styles.circleCheck}>✓</Text>
                ) : (
                  <Text style={[styles.circleNum, isActive && styles.circleNumActive]}>
                    {index + 1}
                  </Text>
                )}
              </View>

              {/* Label */}
              <View style={styles.labelWrap}>
                <Text
                  style={[
                    styles.label,
                    isCompleted && styles.labelCompleted,
                    isActive && styles.labelActive,
                  ]}
                >
                  {step.label}
                </Text>
                {step.description && isActive && (
                  <Text style={styles.desc}>{step.description}</Text>
                )}
              </View>
            </TouchableOpacity>

            {/* Connector */}
            {!isLast && (
              <View style={[styles.connector, isCompleted && styles.connectorCompleted]} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'flex-start' },
  stepRow: { flex: 1, flexDirection: 'column', alignItems: 'center' },
  stepItem: { alignItems: 'center', gap: Spacing[1] },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
  },
  circleCompleted: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  circleActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  circleCheck: {
    color: Colors.textInverse,
    fontSize: Typography.size.base,
    fontWeight: Typography.weight.black,
  },
  circleNum: {
    fontSize: Typography.size.base,
    fontWeight: Typography.weight.bold,
    color: Colors.textTertiary,
  },
  circleNumActive: { color: Colors.textInverse },
  labelWrap: { alignItems: 'center', maxWidth: 80 },
  label: {
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.semibold,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  labelCompleted: { color: Colors.secondary },
  labelActive: { color: Colors.primary, fontWeight: Typography.weight.bold },
  desc: {
    fontSize: Typography.size.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: 2,
  },
  connector: {
    position: 'absolute',
    top: 15,
    left: '50%',
    right: '-50%',
    height: 2,
    backgroundColor: Colors.borderLight,
    zIndex: -1,
  },
  connectorCompleted: { backgroundColor: Colors.secondary },
});
