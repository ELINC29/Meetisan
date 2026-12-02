import * as Device from "expo-device";
import { Tabs } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { useNetworkStatus } from "../../src/hooks/useNetworkStatus";
import { registerForPushNotificationsAsync } from "../../src/lib/notifications";
import { supabase } from "../../src/lib/supabase";

export default function TabsLayout() {
  const [unreadCount, setUnreadCount] = useState(0);
  const wasOfflineRef = useRef(false);
  const { isConnected } = useNetworkStatus();

  const loadUnread = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { count } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("receiver_id", user.id)
      .eq("is_read", false);

    setUnreadCount(count || 0);
  };

  const savePushToken = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const result = await registerForPushNotificationsAsync();

    if (!result.success) {
      // Pas une erreur fatale — l'app fonctionne sans notifications push
      if (result.reason !== "no_eas_project_id") {
        console.log("Push token non enregistré :", result.reason);
      }
      return;
    }

    await supabase.from("push_tokens").upsert(
      [
        {
          user_id: user.id,
          expo_push_token: result.token,
          device_name: Device.deviceName ?? null,
          platform: Platform.OS,
        },
      ],
      { onConflict: "expo_push_token" }
    );
  };

  // Resynchronisation du badge non-lus au retour de connexion
  useEffect(() => {
    if (!isConnected) {
      wasOfflineRef.current = true;
      return;
    }
    if (!wasOfflineRef.current) return;
    wasOfflineRef.current = false;
    loadUnread().catch(() => {});
  }, [isConnected]);

  useEffect(() => {
    let channel: any;

    const setup = async () => {
      await loadUnread();
      await savePushToken();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      channel = supabase
        .channel(`realtime-messages-badge-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${user.id}`,
          },
          async () => {
            await loadUnread();
          }
        )
        .subscribe();
    };

    setup();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#E8500A",
        tabBarInactiveTintColor: "#9B8E88",
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#EBD9CF",
          borderTopWidth: 1,
          paddingBottom: 8,
          paddingTop: 8,
          height: 68,
          shadowColor: "#1C1412",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
          letterSpacing: 0.2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: "Accueil",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 22, color }}>🏠</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="requests"
        options={{
          tabBarLabel: "Demandes",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 22, color }}>📩</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="messages"
        options={{
          tabBarLabel: "Messages",
          tabBarIcon: ({ color }) => (
            <View>
              <Text style={{ fontSize: 22, color }}>💬</Text>
              {unreadCount > 0 && (
                <View
                  style={{
                    position: "absolute",
                    right: -6,
                    top: -4,
                    backgroundColor: "#E8500A",
                    borderRadius: 10,
                    minWidth: 18,
                    height: 18,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 4,
                  }}
                >
                  <Text
                    style={{
                      color: "white",
                      fontSize: 10,
                      fontWeight: "900",
                    }}
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          tabBarLabel: "Profil",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 22, color }}>👤</Text>
          ),
        }}
      />
    </Tabs>
  );
}