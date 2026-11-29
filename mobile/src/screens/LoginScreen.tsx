import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Activity, ArrowRight, Lock, Mail } from "lucide-react-native";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { COLORS } from "../lib/theme";
import { AuthStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    if (!isSupabaseConfigured) {
      setError("Supabase ortam değişkenleri mobile/.env içinde tanımlı değil.");
      return;
    }
    if (!email.trim() || !password) {
      setError("E-posta ve şifre gereklidir.");
      return;
    }

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (authError) {
      setError(
        authError.message === "Invalid login credentials"
          ? "E-posta veya şifre hatalı."
          : authError.message
      );
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={styles.brandIconWrap}>
            <Activity size={26} color={COLORS.emerald} />
          </View>
          <Text style={styles.brandTitle}>DevPulse</Text>
          <Text style={styles.subtitle}>
            Geliştirici odaklı kişisel gelişim ve proje takip alanı
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeading}>Tekrar Hoş Geldin</Text>

          <Text style={styles.label}>E-posta Adresi</Text>
          <View style={styles.inputWrap}>
            <Mail size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="dev@ornek.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <Text style={styles.label}>Şifre</Text>
          <View style={styles.inputWrap}>
            <Lock size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry
            />
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && { opacity: 0.85 },
              loading && { opacity: 0.6 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#09090b" />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>Giriş Yap</Text>
                <ArrowRight size={16} color="#09090b" />
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate("Register")}
            style={styles.footerLinkWrap}
          >
            <Text style={styles.footerText}>
              Hesabın yok mu?{" "}
              <Text style={styles.footerLink}>Hemen kayıt ol</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  brandBlock: {
    alignItems: "center",
    marginBottom: 28,
  },
  brandIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  errorBox: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.35)",
    backgroundColor: COLORS.roseSoft,
    padding: 12,
  },
  errorText: {
    color: "#fda4af",
    fontSize: 12,
  },
  primaryBtn: {
    marginTop: 20,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    color: "#09090b",
    fontSize: 15,
    fontWeight: "700",
  },
  footerLinkWrap: {
    marginTop: 18,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  footerLink: {
    color: COLORS.emerald,
    fontWeight: "600",
  },
});
