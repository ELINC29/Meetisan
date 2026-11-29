import { Tabs } from "expo-router";

export default function ArtisanLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#F35B04",
        tabBarInactiveTintColor: "#9B8E88",
        tabBarStyle: {
          height: 72,
          paddingTop: 8,
          paddingBottom: 10,
          backgroundColor: "#FFFDFC",
          borderTopWidth: 1,
          borderTopColor: "#E7D8CF",
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "800",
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
  color,
}: {
  emoji: string;
  color: string;
}) {
  return (
    <></>
  );
}