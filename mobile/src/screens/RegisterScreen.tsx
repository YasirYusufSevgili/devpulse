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
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Target,
  User,
} from "lucide-react-native";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { COLORS } from "../lib/theme";
import { FOCUS_AREA_PRESETS } from "../types/database";
import { AuthStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<AuthStackParamList, "Register">;

export function RegisterScreen({ navigation }: Props) {
  const [username, setUsername] = useState("");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState("120");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusAreas, setFocusAreas] = useState<string[]>(["Web", "Algorithms"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  function toggleArea(area: string) {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  }

  async function handleRegister() {
    setError(null);
    if (!isSupabaseConfigured) {
      setError("Supabase ortam değişkenleri mobile/.env içinde tanımlı değil.");
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setError("Kullanıcı adı en az 3 karakter olmalıdır.");
      return;
    }
    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalıdır.");
      return;
    }

    const parsedGoal = Math.max(15, Number(dailyGoalMinutes) || 120);

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          username: cleanUsername,
          daily_goal_minutes: parsedGoal,
          focus_areas: focusAreas,
        },
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (!data.session) {
      setVerificationSent(true);
    }
  }

  if (verificationSent) {
    return (
      <View style={[styles.root, styles.centered]}>
        <View style={styles.card}>
          <View style={styles.verifyIconWrap}>
            <CheckCircle2 size={30} color={COLORS.emerald} />
          </View>
          <Text style={[styles.cardHeading, { textAlign: "center", marginTop: 14 }]}>
            Doğrulama E-postası Gönderildi
          </Text>
          <Text style={[styles.subtitle, { marginBottom: 20 }]}>
            {email} adresine gelen onay bağlantısına tıkladıktan sonra giriş
            yapabilirsin.
          </Text>
          <Pressable
            onPress={() => navigation.navigate("Login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Giriş Ekranına Dön</Text>
          </Pressable>
        </View>
      </View>
    );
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
            <Activity size={24} color={COLORS.emerald} />
          </View>
          <Text style={styles.brandTitle}>Profilini Oluştur</Text>
          <Text style={styles.subtitle}>
            Günlük çalışma hedefini ve odak alanlarını belirle
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Kullanıcı Adı</Text>
          <View style={styles.inputWrap}>
            <User size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder="yasir_dev"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
            />
          </View>

          <Text style={styles.label}>Günlük Çalışma Hedefi (dakika)</Text>
          <View style={styles.inputWrap}>
            <Target size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              value={dailyGoalMinutes}
              onChangeText={setDailyGoalMinutes}
              keyboardType="number-pad"
              placeholder="120"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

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

          <Text style={styles.label}>Şifre (en az 6 karakter)</Text>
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

          <Text style={styles.label}>Odak Alanların</Text>
          <View style={styles.chipRow}>
            {FOCUS_AREA_PRESETS.map((area) => {
              const selected = focusAreas.includes(area);
              return (
                <Pressable
                  key={area}
                  onPress={() => toggleArea(area)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text
                    style={[styles.chipText, selected && styles.chipTextSelected]}
                  >
                    {area}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleRegister}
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
                <Text style={styles.primaryBtnText}>Kayıt Ol ve Başla</Text>
                <ArrowRight size={16} color="#09090b" />
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate("Login")}
            style={styles.footerLinkWrap}
          >
            <Text style={styles.footerText}>
              Zaten hesabın var mı?{" "}
              <Text style={styles.footerLink}>Giriş yap</Text>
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
  centered: {
    justifyContent: "center",
    padding: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 40,
  },
  brandBlock: {
    alignItems: "center",
    marginBottom: 22,
  },
  brandIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  verifyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  brandTitle: {
    marginTop: 12,
    fontSize: 23,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  subtitle: {
    marginTop: 4,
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
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 12,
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
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipSelected: {
    borderColor: COLORS.indigo,
    backgroundColor: COLORS.indigoSoft,
  },
  chipText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#c7d2fe",
    fontWeight: "600",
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
    marginTop: 16,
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
