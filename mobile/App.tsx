import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/context/AuthContext";
import { FocusTimerProvider } from "./src/context/FocusTimerContext";
import { RootNavigator } from "./src/navigation/RootNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <FocusTimerProvider>
          <RootNavigator />
        </FocusTimerProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
