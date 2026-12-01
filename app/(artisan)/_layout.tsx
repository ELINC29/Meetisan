import { Tabs } from "expo-router";
import { Text } from "react-native";

export default function ArtisanLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#1C0A00",
        tabBarInactiveTintColor: "#9B8E88",
        tabBarStyle: {
          height: 72,
          paddingTop: 8,
          paddingBottom: 10,
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#EBD9CF",
          shadowColor: "#1C0A00",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 10,
          elevation: 10,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "800",
          letterSpacing: 0.2,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Accueil",
          tabBarIcon: ({ color }) => <ArtisanTabIcon emoji="🏠" color={color} />,
        }}
      />
      <Tabs.Screen
        name="missions"
        options={{
          title: "Missions",
          tabBarIcon: ({ color }) => <ArtisanTabIcon emoji="📋" color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarIcon: ({ color }) => <ArtisanTabIcon emoji="💬" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color }) => <ArtisanTabIcon emoji="👤" color={color} />,
        }}
      />
    </Tabs>
  );
}

function ArtisanTabIcon({
  emoji,
  color,
}: {
  emoji: string;
  color: string;
}) {
  return (
    <TabsEmoji emoji={emoji} color={color} />
  );
}

function TabsEmoji({
  emoji,
}: {
  emoji: string;
  color: string;
}) {
  return (
    <Text style={{ fontSize: 22 }}>{emoji}</Text>
  );
}