import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import {
  CheckCircle2,
  ChevronDown,
  FolderKanban,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { TimerMode, useFocusTimer } from "../context/FocusTimerContext";
import { supabase } from "../lib/supabase";
import { formatDateTime, formatMinutes } from "../lib/analytics";
import { COLORS } from "../lib/theme";
import { FocusSession } from "../types/database";

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusScreen() {
  const { user, dataVersion, bumpDataVersion } = useAuth();
  const {
    mode,
    customMinutes,
    durationSeconds,
    remainingSeconds,
    isRunning,
    selectedProjectId,
    projects,
    todayMinutes,
    dailyGoalMinutes,
    savingSession,
    toastMessage,
    setMode,
    setCustomMinutes,
    setSelectedProjectId,
    startTimer,
    pauseTimer,
    resetTimer,
    completeEarlyAndSave,
    clearToast,
  } = useFocusTimer();

  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("focus_sessions")
      .select("*")
      .eq("user_id", user.id)
      .order("completed_at", { ascending: false })
      .limit(15);
    setSessions((data ?? []) as FocusSession[]);
  }, [user]);

  useEffect(() => {
    void loadSessions();
  }, [dataVersion, loadSessions]);

  useFocusEffect(
    useCallback(() => {
      void loadSessions();
    }, [loadSessions])
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const selectedProjectTitle = selectedProjectId
    ? projectMap.get(selectedProjectId) ?? "Seçili Proje"
    : "Genel Odak (Proje bağımsız)";

  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const progressRatio =
    durationSeconds > 0
      ? Math.max(
          0,
          Math.min(1, (durationSeconds - remainingSeconds) / durationSeconds)
        )
      : 0;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const elapsedMinutes = Math.floor((durationSeconds - remainingSeconds) / 60);

  const goalPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  async function handleDeleteSession(id: string) {
    if (!user) return;
    await supabase
      .from("focus_sessions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    bumpDataVersion();
    void loadSessions();
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {toastMessage && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMessage}</Text>
          <Pressable onPress={clearToast}>
            <X size={16} color={COLORS.emerald} />
          </Pressable>
        </View>
      )}

      {/* Timer Card */}
      <View style={styles.card}>
        <View style={styles.modeRow}>
          {(
            [
              { id: "pomodoro", label: "25 dk" },
              { id: "deep", label: "50 dk" },
              { id: "custom", label: "Özel" },
            ] as { id: TimerMode; label: string }[]
          ).map((m) => (
            <Pressable
              key={m.id}
              disabled={isRunning}
              onPress={() => setMode(m.id)}
              style={[
                styles.modeBtn,
                mode === m.id && styles.modeBtnActive,
                isRunning && { opacity: 0.6 },
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  mode === m.id && styles.modeBtnTextActive,
                ]}
              >
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === "custom" && (
          <View style={styles.customRow}>
            <Text style={styles.customLabel}>Süre (dk):</Text>
            <TextInput
              style={styles.customInput}
              editable={!isRunning}
              keyboardType="number-pad"
              value={String(customMinutes)}
              onChangeText={(txt) => setCustomMinutes(Number(txt))}
            />
          </View>
        )}

        {/* SVG Circular Timer */}
        <View style={styles.ringContainer}>
          <Svg width={220} height={220} viewBox="0 0 220 220">
            <Defs>
              <LinearGradient id="focusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={COLORS.emerald} />
                <Stop offset="100%" stopColor={COLORS.indigo} />
              </LinearGradient>
            </Defs>
            <Circle
              cx="110"
              cy="110"
              r={radius}
              stroke={COLORS.elevated}
              strokeWidth={10}
              fill="none"
            />
            <Circle
              cx="110"
              cy="110"
              r={radius}
              stroke="url(#focusGrad)"
              strokeWidth={10}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              origin="110, 110"
              rotation={-90}
            />
          </Svg>

          <View style={styles.ringCenter}>
            <Text style={styles.clockText}>{formatClock(remainingSeconds)}</Text>
            <Text style={styles.clockSub}>
              {isRunning ? "Odaklanılıyor..." : "Hazır"}
            </Text>
          </View>
        </View>

        {/* Project Picker */}
        <Pressable
          onPress={() => setProjectPickerOpen(true)}
          style={styles.projectSelector}
        >
          <FolderKanban size={16} color={COLORS.indigo} />
          <Text style={styles.projectSelectorText} numberOfLines={1}>
            {selectedProjectTitle}
          </Text>
          <ChevronDown size={16} color={COLORS.textMuted} />
        </Pressable>

        {/* Controls */}
        <View style={styles.controlsRow}>
          <Pressable
            onPress={isRunning ? pauseTimer : startTimer}
            style={[
              styles.mainBtn,
              { backgroundColor: isRunning ? COLORS.amber : COLORS.emerald },
            ]}
          >
            {isRunning ? (
              <>
                <Pause size={18} color="#09090b" />
                <Text style={styles.mainBtnText}>Duraklat</Text>
              </>
            ) : (
              <>
                <Play size={18} color="#09090b" />
                <Text style={styles.mainBtnText}>Başlat</Text>
              </>
            )}
          </Pressable>

          <Pressable onPress={resetTimer} style={styles.resetBtn}>
            <RotateCcw size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        {elapsedMinutes >= 1 && (
          <Pressable
            disabled={savingSession}
            onPress={completeEarlyAndSave}
            style={styles.earlyBtn}
          >
            <CheckCircle2 size={16} color="#c7d2fe" />
            <Text style={styles.earlyBtnText}>
              Bitir ve Kaydet ({elapsedMinutes} dk)
            </Text>
          </Pressable>
        )}
      </View>

      {/* Daily Goal Card */}
      <View style={styles.card}>
        <View style={styles.goalHeader}>
          <Text style={styles.sectionTitle}>Bugünkü Hedef İlerlemesi</Text>
          <Text style={styles.goalPct}>%{goalPct}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${goalPct}%` }]} />
        </View>
        <Text style={styles.goalSub}>
          {formatMinutes(todayMinutes)} / {formatMinutes(dailyGoalMinutes)}
        </Text>
      </View>

      {/* Recent Focus Sessions */}
      <View style={styles.card}>
        <View style={styles.sessionHeader}>
          <Timer size={16} color={COLORS.emerald} />
          <Text style={styles.sectionTitle}>Son Odak Oturumları</Text>
        </View>

        {sessions.length === 0 ? (
          <Text style={styles.emptyText}>
            Henüz kaydedilmiş odak oturumu yok.
          </Text>
        ) : (
          <View style={{ gap: 8, marginTop: 12 }}>
            {sessions.map((s) => (
              <View key={s.id} style={styles.sessionRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionProj} numberOfLines={1}>
                    {s.project_id
                      ? projectMap.get(s.project_id) ?? "Proje"
                      : "Genel Odak Oturumu"}
                  </Text>
                  <Text style={styles.sessionTime}>
                    {formatDateTime(s.completed_at)}
                  </Text>
                </View>

                <View style={styles.sessionRight}>
                  <Text style={styles.sessionDur}>+{s.duration_minutes} dk</Text>
                  <Pressable onPress={() => handleDeleteSession(s.id)}>
                    <Trash2 size={15} color={COLORS.textMuted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Project Picker Modal */}
      <Modal
        visible={projectPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setProjectPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Proje Seç</Text>
              <Pressable onPress={() => setProjectPickerOpen(false)}>
                <X size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <ScrollView>
              <Pressable
                onPress={() => {
                  setSelectedProjectId("");
                  setProjectPickerOpen(false);
                }}
                style={[
                  styles.pickerOption,
                  !selectedProjectId && styles.pickerOptionActive,
                ]}
              >
                <Text style={styles.pickerOptionText}>
                  Genel Odak (Proje bağımsız)
                </Text>
              </Pressable>

              {projects.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    setSelectedProjectId(p.id);
                    setProjectPickerOpen(false);
                  }}
                  style={[
                    styles.pickerOption,
                    selectedProjectId === p.id && styles.pickerOptionActive,
                  ]}
                >
                  <Text style={styles.pickerOptionText}>{p.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  toastText: { flex: 1, fontSize: 12, color: COLORS.emerald, fontWeight: "600" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingVertical: 10,
    alignItems: "center",
  },
  modeBtnActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  modeBtnText: { fontSize: 13, fontWeight: "600", color: COLORS.textSecondary },
  modeBtnTextActive: { color: COLORS.emerald },
  customRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  customLabel: { fontSize: 13, color: COLORS.textSecondary },
  customInput: {
    width: 72,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 6,
    textAlign: "center",
    color: COLORS.textPrimary,
    fontWeight: "700",
  },
  ringContainer: {
    marginVertical: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  clockText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 40,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  clockSub: { marginTop: 4, fontSize: 12, color: COLORS.textSecondary },
  projectSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
  },
  projectSelectorText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: "500",
  },
  controlsRow: {
    marginTop: 16,
    flexDirection: "row",
    gap: 10,
  },
  mainBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mainBtnText: { color: "#09090b", fontSize: 15, fontWeight: "700" },
  resetBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  earlyBtn: {
    marginTop: 10,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.4)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  earlyBtnText: { color: "#c7d2fe", fontSize: 13, fontWeight: "600" },
  goalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.textPrimary },
  goalPct: { fontSize: 15, fontWeight: "700", color: COLORS.emerald },
  progressTrack: {
    marginTop: 10,
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.elevated,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.emerald,
  },
  goalSub: { marginTop: 8, fontSize: 12, color: COLORS.textSecondary },
  sessionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  emptyText: {
    marginTop: 12,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 10,
  },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  sessionProj: { fontSize: 13, fontWeight: "600", color: COLORS.textPrimary },
  sessionTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  sessionRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  sessionDur: { fontSize: 12, fontWeight: "700", color: COLORS.emerald },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalCard: {
    maxHeight: "70%",
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: COLORS.textPrimary },
  pickerOption: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    padding: 14,
    marginBottom: 8,
  },
  pickerOptionActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  pickerOptionText: { fontSize: 14, color: COLORS.textPrimary, fontWeight: "500" },
});
