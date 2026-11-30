import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getNotificationPreferences,
  upsertNotificationPreferences,
} from "../../src/lib/notifications";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "../../src/types/messaging";
import type { NotificationPreferences } from "../../src/types/messaging";

type Prefs = Omit<NotificationPreferences, "id" | "user_id" | "created_at" | "updated_at">;

export default function NotificationPreferencesPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_NOTIFICATION_PREFERENCES);

  useEffect(() => {
    getNotificationPreferences().then((data) => {
      if (data) {
        const { id, user_id, created_at, updated_at, ...rest } = data;
        setPrefs(rest);
      }
    }).finally(() => setLoading(false));
  }, []);

  const toggle = async (key: keyof Prefs) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    setSaving(true);
    try {
      await upsertNotificationPreferences(updated);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F35B04" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.pageTitle}>Préférences de notifications</Text>
        {saving && <Text style={styles.saving}>Enregistrement...</Text>}

        <Section title="Canaux">
          <Row
            label="Notifications push"
            description="Alertes sur votre téléphone"
            value={prefs.push_enabled}
            onToggle={() => toggle("push_enabled")}
          />
          <Row
            label="Email"
            description="Nécessite une configuration externe"
            value={prefs.email_enabled}
            onToggle={() => toggle("email_enabled")}
          />
          <Row
            label="SMS"
            description="Nécessite un service SMS (non activé)"
            value={prefs.sms_enabled}
            onToggle={() => toggle("sms_enabled")}
          />
          <Row
            label="WhatsApp"
            description="Nécessite une intégration WhatsApp Business (non activée)"
            value={prefs.whatsapp_enabled}
            onToggle={() => toggle("whatsapp_enabled")}
          />
        </Section>

        <Section title="Événements">
          <Row
            label="Mises à jour de réservation"
            description="Changements de statut, confirmations"
            value={prefs.booking_updates}
            onToggle={() => toggle("booking_updates")}
          />
          <Row
            label="Nouveaux messages"
            description="Messages de clients ou d'artisans"
            value={prefs.new_messages}
            onToggle={() => toggle("new_messages")}
          />
          <Row
            label="Rappels"
            description="Rappels avant une intervention"
            value={prefs.reminders}
            onToggle={() => toggle("reminders")}
          />
          <Row
            label="Marketing"
            description="Offres et actualités Meetisan"
            value={prefs.marketing}
            onToggle={() => toggle("marketing")}
          />
        </Section>

        <Section title="Heures silencieuses">
          <Row
            label="Activer les heures silencieuses"
            description={`Pas de push entre ${prefs.quiet_hours_start} et ${prefs.quiet_hours_end}`}
            value={prefs.quiet_hours_enabled}
            onToggle={() => toggle("quiet_hours_enabled")}
          />
        </Section>

        <View style={styles.note}>
          <Text style={styles.noteText}>
            Note : les canaux email, SMS et WhatsApp nécessitent une configuration
            externe (API keys). Contactez votre administrateur pour les activer.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Row({
  label,
  description,
  value,
  onToggle,
}: {
  label: string;
  description?: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {description && <Text style={styles.rowDesc}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: "#E7D8CF", true: "#F35B04" }}
        thumbColor="white"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  container: { padding: 18, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  pageTitle: { fontSize: 26, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  saving: { color: "#F35B04", fontSize: 13, fontWeight: "600", marginBottom: 12 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 13, fontWeight: "800", color: "#8F837D", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  sectionCard: { backgroundColor: "white", borderRadius: 20, borderWidth: 1.5, borderColor: "#E7D8CF", overflow: "hidden" },
  row: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: "#F4EDE9",
  },
  rowText: { flex: 1, marginRight: 12 },
  rowLabel: { fontSize: 15, fontWeight: "700", color: "#1C1412" },
  rowDesc: { fontSize: 13, color: "#8F837D", marginTop: 2 },
  note: {
    backgroundColor: "#FFF3EC", borderRadius: 16, padding: 16,
    borderWidth: 1.5, borderColor: "#F7C3A8", marginTop: 8,
  },
  noteText: { color: "#7B4F2E", fontSize: 13, lineHeight: 20 },
});
