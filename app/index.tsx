import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { supabase } from "../src/lib/supabase";

const ONBOARDING_SEEN_KEY = "meetisan_onboarding_seen_v1";

export default function Index() {
  const scale = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const router = useRouter();

  useEffect(() => {
    // Animation
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    const navigate = async () => {
      try {
        // Si l'utilisateur est déjà connecté, ne pas montrer l'onboarding
        const { data: { session } } = await supabase.auth.getSession();
        if (session) return; // NavigationGuard redirigera vers le bon espace

        // Première utilisation : montrer onboarding
        const seen = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY).catch(() => null);
        if (!seen) {
          await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "1").catch(() => {});
        }
        router.replace("/onboarding");
      } catch {
        router.replace("/onboarding");
      }
    };

    // Navigation séparée après 2 secondes (splash screen)
    const timer = setTimeout(navigate, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View
        style={{ alignItems: "center", transform: [{ scale }], opacity }}
      >
        <View style={styles.logoBox}>
          <Text style={styles.emoji}>👷</Text>
        </View>
        <Text style={styles.title}>
          MEE<Text style={styles.titleAccent}>TISAN</Text>
        </Text>
        <Text style={styles.tagline}>TROUVE TON ARTISAN</Text>
      </Animated.View>

      <View style={styles.bottom}>
        <Text style={styles.flag}>🇨🇮 Made in Côte d'Ivoire</Text>
        <Text style={styles.meeky}>
          Fait par{" "}
          <Text style={{ color: "#E8500A", fontWeight: "800" }}>
            MEEKYS TECH
          </Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1C0A00",
    alignItems: "center",
    justifyContent: "center",
  },
  logoBox: {
    width: 90,
    height: 90,
    borderRadius: 28,
    backgroundColor: "#E8500A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: "#E8500A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
  },
  emoji: { fontSize: 44 },
  title: {
    fontSize: 48,
    fontWeight: "900",
    color: "white",
    letterSpacing: -1,
  },
  titleAccent: { color: "#E8500A" },
  tagline: {
    fontSize: 11,
    color: "#F59E0B",
    letterSpacing: 4,
    fontWeight: "700",
    marginTop: 8,
  },
  bottom: {
    position: "absolute",
    bottom: 36,
    alignItems: "center",
    gap: 4,
  },
  flag: {
    fontSize: 12,
    color: "rgba(255,255,255,0.25)",
    fontWeight: "600",
  },
  meeky: {
    fontSize: 12,
    color: "rgba(255,255,255,0.35)",
    fontWeight: "600",
  },
});