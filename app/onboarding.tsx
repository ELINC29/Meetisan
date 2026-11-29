import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function Onboarding() {
  const router = useRouter();
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(30)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const featuresOpacity = useRef(new Animated.Value(0)).current;
  const buttonsOpacity = useRef(new Animated.Value(0)).current;
  const buttonsY = useRef(new Animated.Value(40)).current;
  const glowScale = useRef(new Animated.Value(0.8)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowScale, {
          toValue: 1.15,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 0.8,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.sequence([
      Animated.timing(glowOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(subtitleOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(featuresOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(buttonsOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(buttonsY, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.bgCircle1} />
      <View style={styles.bgCircle2} />

      {/* Hero */}
      <View style={styles.hero}>
        <Animated.View
          style={[
            styles.glow,
            { transform: [{ scale: glowScale }], opacity: glowOpacity },
          ]}
        />
        <Animated.View
          style={[
            styles.logoBox,
            { opacity: glowOpacity, transform: [{ scale: glowScale }] },
          ]}
        >
          <Text style={styles.logoEmoji}>👷</Text>
        </Animated.View>

        <Animated.View
          style={{
            opacity: titleOpacity,
            transform: [{ translateY: titleY }],
            alignItems: "center",
          }}
        >
          <Text style={styles.title}>
            <Text style={styles.titleDark}>MEE</Text>
            <Text style={styles.titleOrange}>TISAN</Text>
          </Text>
          <View style={styles.titleUnderline} />
        </Animated.View>

        <Animated.Text
          style={[styles.tagline, { opacity: subtitleOpacity }]}
        >
          🇨🇮 La solution N°1 des artisans en Côte d'Ivoire
        </Animated.Text>
      </View>

      {/* Features */}
      <Animated.View style={[styles.features, { opacity: featuresOpacity }]}>
        {[
          { icon: "⚡", text: "Artisan disponible en moins de 1h" },
          { icon: "✅", text: "Artisans vérifiés et notés" },
          { icon: "🏆", text: "Artisans avec expérience certifiée" },
          { icon: "📍", text: "Près de chez toi à Abidjan" },
        ].map((item, i) => (
          <View key={i} style={styles.feature}>
            <View style={styles.featureIconBox}>
              <Text style={styles.featureIcon}>{item.icon}</Text>
            </View>
            <Text style={styles.featureText}>{item.text}</Text>
          </View>
        ))}
      </Animated.View>

      {/* Boutons */}
      <Animated.View
        style={[
          styles.buttons,
          {
            opacity: buttonsOpacity,
            transform: [{ translateY: buttonsY }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.btnPrimary}
          activeOpacity={0.85}
          onPress={() => router.push("/auth/login?type=client")}
        >
          <Text style={styles.btnPrimaryText}>🔍  Je cherche un artisan</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.btnSecondary}
          activeOpacity={0.85}
          onPress={() => router.push("/auth/login?type=artisan")}
        >
          <Text style={styles.btnSecondaryText}>🔧  Je suis artisan</Text>
        </TouchableOpacity>

        <Text style={styles.terms}>
          En continuant, tu acceptes nos{" "}
          <Text style={styles.link}>Conditions d'utilisation</Text>
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F0",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 44,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  bgCircle1: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#E8500A10",
    top: -80,
    right: -80,
  },
  bgCircle2: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#F59E0B08",
    bottom: 100,
    left: -60,
  },
  hero: { alignItems: "center", gap: 12 },
  glow: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#E8500A30",
    top: -10,
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "#E8500A",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#E8500A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    marginBottom: 4,
  },
  logoEmoji: { fontSize: 38 },
  title: {
    fontSize: 52,
    fontWeight: "900",
    letterSpacing: -2,
    lineHeight: 56,
  },
  titleDark: { color: "#1C1412" },
  titleOrange: { color: "#E8500A" },
  titleUnderline: {
    width: 60,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E8500A",
    marginTop: 6,
  },
  tagline: {
    fontSize: 13,
    color: "#9B8E88",
    textAlign: "center",
    fontWeight: "600",
    marginTop: 4,
  },
  features: {
    backgroundColor: "white",
    borderRadius: 22,
    padding: 20,
    gap: 14,
    shadowColor: "#E8500A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: "#F5EDE6",
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFF3EC",
    alignItems: "center",
    justifyContent: "center",
  },
  featureIcon: { fontSize: 20 },
  featureText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1C1412",
    flex: 1,
  },
  buttons: { gap: 12 },
  btnPrimary: {
    backgroundColor: "#E8500A",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    shadowColor: "#E8500A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
  },
  btnPrimaryText: {
    color: "white",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  btnSecondary: {
    backgroundColor: "white",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E8500A",
  },
  btnSecondaryText: {
    color: "#E8500A",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  terms: {
    textAlign: "center",
    fontSize: 11,
    color: "#9B8E88",
    marginTop: 2,
  },
  link: {
    color: "#E8500A",
    fontWeight: "700",
  },
});