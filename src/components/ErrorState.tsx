import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Props = {
  message?: string;
  onRetry?: () => void;
};

export default function ErrorState({ message, onRetry }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>⚠️</Text>
      <Text style={styles.title}>Une erreur est survenue</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {onRetry && (
        <TouchableOpacity style={styles.btn} onPress={onRetry} activeOpacity={0.8}>
          <Text style={styles.btnText}>Réessayer</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  emoji: { fontSize: 48 },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1C1412",
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    color: "#8F837D",
    textAlign: "center",
    lineHeight: 20,
  },
  btn: {
    marginTop: 8,
    backgroundColor: "#E8500A",
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  btnText: {
    color: "white",
    fontWeight: "800",
    fontSize: 15,
  },
});
