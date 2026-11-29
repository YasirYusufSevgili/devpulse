import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Flame, LogOut, Save, Target, User } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { COLORS } from "../lib/theme";
import { FOCUS_AREA_PRESETS } from "../types/database";

export function SettingsScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [username, setUsername] = useState(profile?.username ?? "");
  const [dailyGoal, setDailyGoal] = useState(
    String(profile?.daily_goal_minutes ?? 120)
  );
  const [focusAreas, setFocusAreas] = useState<string[]>(
    profile?.focus_areas ?? []
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setUsername(profile.username ?? "");
    setDailyGoal(String(profile.daily_goal_minutes ?? 120));
    setFocusAreas(profile.focus_areas ?? []);
  }, [profile]);

  function toggleArea(area: string) {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  }

  async function handleSave() {
    if (!user) return;
    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      Alert.alert("Hata", "Kullanıcı adı en az 3 karakter olmalıdır.");
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        username: cleanUsername,
        daily_goal_minutes: Math.max(15, Number(dailyGoal) || 120),
        focus_areas: focusAreas,
        onboarding_completed: true,
      })
      .eq("id", user.id);
    setSaving(false);

    if (error) {
      Alert.alert(
        "Hata",
        error.code === "23505"
          ? "Bu kullanıcı adı zaten alınmış."
          : error.message
      );
      return;
    }

    await refreshProfile();
    Alert.alert("Kaydedildi", "Profil ayarların güncellendi.");
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Streak Banner */}
      <View style={styles.streakCard}>
        <View style={styles.streakIcon}>
          <Flame size={22} color={COLORS.amber} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.streakTitle}>
            {profile?.current_streak ?? 0} Günlük Seri
          </Text>
          <Text style={styles.streakSub}>{user?.email ?? ""}</Text>
        </View>
      </View>

      {/* Profile Form */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Profil ve Hedef</Text>

        <Text style={styles.label}>Kullanıcı Adı</Text>
        <View style={styles.inputWrap}>
          <User size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />
        </View>

        <Text style={styles.label}>Günlük Çalışma Hedefi (dakika)</Text>
        <View style={styles.inputWrap}>
          <Target size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.input}
            value={dailyGoal}
            onChangeText={setDailyGoal}
            keyboardType="number-pad"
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

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={styles.saveBtn}
        >
          {saving ? (
            <ActivityIndicator color="#09090b" />
          ) : (
            <>
              <Save size={16} color="#09090b" />
              <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
            </>
          )}
        </Pressable>
      </View>

      <Pressable onPress={signOut} style={styles.logoutBtn}>
        <LogOut size={16} color={COLORS.rose} />
        <Text style={styles.logoutText}>Hesaptan Çıkış Yap</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  streakCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  streakIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  streakTitle: { fontSize: 16, fontWeight: "700", color: COLORS.textPrimary },
  streakSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: COLORS.textPrimary },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginTop: 14,
    marginBottom: 6,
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
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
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
  chipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "500" },
  chipTextSelected: { color: "#c7d2fe", fontWeight: "600" },
  saveBtn: {
    marginTop: 22,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveBtnText: { color: "#09090b", fontSize: 15, fontWeight: "700" },
  logoutBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: { color: "#fda4af", fontSize: 14, fontWeight: "700" },
});
