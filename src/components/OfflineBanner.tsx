import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { useNetworkStatus } from "../hooks/useNetworkStatus";

export default function OfflineBanner() {
  const { isConnected } = useNetworkStatus();
  const translateY = useRef(new Animated.Value(-48)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: isConnected ? -48 : 0,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [isConnected]);

  return (
    <Animated.View
      style={[styles.banner, { transform: [{ translateY }] }]}
      pointerEvents="none"
    >
      <Text style={styles.text}>⚠️ Hors ligne — vérifiez votre connexion</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 48,
    backgroundColor: "#E85D1F",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  text: {
    color: "white",
    fontWeight: "800",
    fontSize: 13,
  },
});
