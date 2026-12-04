import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { theme } from "../../lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const icons: Record<string, { on: IconName; off: IconName }> = {
  index: { on: "heart", off: "heart-outline" },
  learn: { on: "play-circle", off: "play-circle-outline" },
  map: { on: "location", off: "location-outline" },
  sos: { on: "warning", off: "warning-outline" },
  profile: { on: "person", off: "person-outline" },
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.violetDeep,
        tabBarInactiveTintColor: "#a99bb8",
        tabBarStyle: {
          height: 74,
          paddingTop: 6,
          paddingBottom: 12,
          backgroundColor: "rgba(255,255,255,0.96)",
          borderTopColor: theme.line,
        },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Mira",
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? icons.index.on : icons.index.off} size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: "Learn",
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? icons.learn.on : icons.learn.off} size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: "Map",
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? icons.map.on : icons.map.off} size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="sos"
        options={{
          title: "SOS",
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? icons.sos.on : icons.sos.off} size={size} color={theme.roseDeep} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "You",
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? icons.profile.on : icons.profile.off} size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
    </Tabs>
  );
}
