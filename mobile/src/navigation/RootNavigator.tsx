import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  BookOpenText,
  FolderKanban,
  LayoutDashboard,
  Timer,
  UserCircle,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useFocusTimer } from "../context/FocusTimerContext";
import { COLORS } from "../lib/theme";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { ProjectsScreen } from "../screens/ProjectsScreen";
import { ProjectDetailScreen } from "../screens/ProjectDetailScreen";
import { StudyLogsScreen } from "../screens/StudyLogsScreen";
import { FocusScreen } from "../screens/FocusScreen";
import { SettingsScreen } from "../screens/SettingsScreen";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type AppStackParamList = {
  MainTabs: undefined;
  ProjectDetail: { projectId: string; title?: string };
};

export type MainTabParamList = {
  Dashboard: undefined;
  Projects: undefined;
  Logs: undefined;
  Focus: undefined;
  Settings: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const DEVPULSE_NAV_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: COLORS.emerald,
    background: COLORS.bg,
    card: COLORS.card,
    text: COLORS.textPrimary,
    border: COLORS.border,
    notification: COLORS.indigo,
  },
};

function MainTabs() {
  const { isRunning, remainingSeconds } = useFocusTimer();
  const mins = Math.floor(remainingSeconds / 60);

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.bg,
        },
        headerShadowVisible: false,
        headerTintColor: COLORS.textPrimary,
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 18,
        },
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.emerald,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: "Panel",
          headerTitle: "DevPulse",
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard color={color} size={size - 2} />
          ),
        }}
      />
      <Tab.Screen
        name="Projects"
        component={ProjectsScreen}
        options={{
          title: "Projeler",
          tabBarIcon: ({ color, size }) => (
            <FolderKanban color={color} size={size - 2} />
          ),
        }}
      />
      <Tab.Screen
        name="Logs"
        component={StudyLogsScreen}
        options={{
          title: "Günlük",
          headerTitle: "Çalışma Günlüğü",
          tabBarIcon: ({ color, size }) => (
            <BookOpenText color={color} size={size - 2} />
          ),
        }}
      />
      <Tab.Screen
        name="Focus"
        component={FocusScreen}
        options={{
          title: "Odak",
          headerTitle: "Odak Zamanlayıcı",
          tabBarBadge: isRunning ? `${mins}d` : undefined,
          tabBarBadgeStyle: {
            backgroundColor: COLORS.emerald,
            color: "#09090b",
            fontSize: 10,
            fontWeight: "700",
          },
          tabBarIcon: ({ color, size }) => (
            <Timer color={color} size={size - 2} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: "Profil",
          headerTitle: "Profil & Ayarlar",
          tabBarIcon: ({ color, size }) => (
            <UserCircle color={color} size={size - 2} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: COLORS.bg,
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        <ActivityIndicator size="large" color={COLORS.emerald} />
        <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
          DevPulse yükleniyor...
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={DEVPULSE_NAV_THEME}>
      {user ? (
        <AppStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.bg },
            headerTintColor: COLORS.textPrimary,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: COLORS.bg },
          }}
        >
          <AppStack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <AppStack.Screen
            name="ProjectDetail"
            component={ProjectDetailScreen}
            options={({ route }) => ({
              title: route.params.title || "Proje Detayı",
              headerBackTitle: "Geri",
            })}
          />
        </AppStack.Navigator>
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.bg },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}
