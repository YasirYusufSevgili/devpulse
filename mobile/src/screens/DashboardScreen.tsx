import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, { Circle } from "react-native-svg";
import {
  ArrowRight,
  BookOpenText,
  Clock,
  Flame,
  FolderGit2,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
  HeatmapDay,
  buildCategoryDistribution,
  buildHeatmapDays,
  computeStreakFromDates,
  computeTodayMinutes,
  formatMinutes,
  formatShortDate,
} from "../lib/analytics";
import { COLORS } from "../lib/theme";
import { FocusSession, Project, StudyLog } from "../types/database";
import { AppStackParamList } from "../navigation/RootNavigator";

const HEATMAP_COLORS: Record<HeatmapDay["level"], string> = {
  0: "#27272a",
  1: "#064e3b",
  2: "#047857",
  3: "#10b981",
  4: "#34d399",
};

export function DashboardScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user, profile, dataVersion, refreshProfile } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [recentLogs, setRecentLogs] = useState<
    Pick<StudyLog, "id" | "category" | "duration_minutes" | "logged_at">[]
  >([]);
  const [totalLogsCount, setTotalLogsCount] = useState(0);
  const [recentSessions, setRecentSessions] = useState<
    Pick<FocusSession, "id" | "duration_minutes" | "completed_at">[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    const windowStart = new Date();
    windowStart.setDate(windowStart.getDate() - 90);
    const windowIso = windowStart.toISOString();

    const [projRes, logsRes, totalCountRes, sessRes] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_logs")
        .select("id, category, duration_minutes, logged_at")
        .eq("user_id", user.id)
        .gte("logged_at", windowIso),
      supabase
        .from("study_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase
        .from("focus_sessions")
        .select("id, duration_minutes, completed_at")
        .eq("user_id", user.id)
        .gte("completed_at", windowIso),
    ]);

    setProjects((projRes.data ?? []) as Project[]);
    setRecentLogs(
      (logsRes.data ?? []) as Pick<
        StudyLog,
        "id" | "category" | "duration_minutes" | "logged_at"
      >[]
    );
    setTotalLogsCount(totalCountRes.count ?? logsRes.data?.length ?? 0);
    setRecentSessions(
      (sessRes.data ?? []) as Pick<
        FocusSession,
        "id" | "duration_minutes" | "completed_at"
      >[]
    );
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [dataVersion, loadDashboard]);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([loadDashboard(), refreshProfile()]);
    setRefreshing(false);
  }

  const dailyGoalMinutes = profile?.daily_goal_minutes ?? 120;
  const todayMinutes = useMemo(
    () => computeTodayMinutes(recentLogs, recentSessions),
    [recentLogs, recentSessions]
  );
  const goalPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === "active"),
    [projects]
  );
  const topActiveProjects = useMemo(
    () => activeProjects.slice(0, 3),
    [activeProjects]
  );

  const computedStreak = useMemo(
    () => computeStreakFromDates(recentLogs, recentSessions),
    [recentLogs, recentSessions]
  );
  const currentStreak = Math.max(profile?.current_streak ?? 0, computedStreak);

  const heatmapDays = useMemo(
    () => buildHeatmapDays(recentLogs, recentSessions, 90),
    [recentLogs, recentSessions]
  );

  const heatmapWeeks = useMemo(() => {
    const padded: (HeatmapDay | null)[] = [];
    if (heatmapDays.length > 0) {
      const firstDate = new Date(`${heatmapDays[0].dateKey}T00:00:00`);
      const mondayIdx = (firstDate.getDay() + 6) % 7;
      for (let i = 0; i < mondayIdx; i += 1) padded.push(null);
    }
    for (const d of heatmapDays) padded.push(d);
    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      const slice = padded.slice(i, i + 7);
      while (slice.length < 7) slice.push(null);
      cols.push(slice);
    }
    return cols;
  }, [heatmapDays]);

  const categoryStats = useMemo(
    () => buildCategoryDistribution(recentLogs, recentSessions),
    [recentLogs, recentSessions]
  );
  const totalCategoryMins = useMemo(
    () => categoryStats.reduce((acc, s) => acc + s.minutes, 0),
    [categoryStats]
  );

  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.emerald} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={COLORS.emerald}
        />
      }
    >
      <View style={styles.greetingRow}>
        <View>
          <Text style={styles.greetingTitle}>
            Merhaba, {profile?.username ?? "Geliştirici"}
          </Text>
          <Text style={styles.greetingSub}>
            Günlük çalışma ritmin ve proje özetin
          </Text>
        </View>
      </View>

      {/* 2x2 KPI Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>Bugünkü Hedef</Text>
            <View style={[styles.kpiIcon, { backgroundColor: COLORS.emeraldSoft }]}>
              <Clock size={14} color={COLORS.emerald} />
            </View>
          </View>
          <Text style={styles.kpiValue}>{formatMinutes(todayMinutes)}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${goalPct}%` }]} />
          </View>
          <Text style={styles.kpiSub}>
            %{goalPct} • Hedef {formatMinutes(dailyGoalMinutes)}
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>Aktif Proje</Text>
            <View style={[styles.kpiIcon, { backgroundColor: COLORS.indigoSoft }]}>
              <FolderGit2 size={14} color={COLORS.indigo} />
            </View>
          </View>
          <Text style={styles.kpiValue}>{activeProjects.length}</Text>
          <Text style={styles.kpiSub}>Toplam {projects.length} proje</Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>Seri (Streak)</Text>
            <View style={[styles.kpiIcon, { backgroundColor: COLORS.amberSoft }]}>
              <Flame size={14} color={COLORS.amber} />
            </View>
          </View>
          <Text style={styles.kpiValue}>{currentStreak} gün</Text>
          <Text style={styles.kpiSub}>
            {currentStreak > 0 ? "Harika gidiyorsun!" : "Bugün ilk kaydı ekle"}
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>Teknik Log</Text>
            <View style={[styles.kpiIcon, { backgroundColor: COLORS.emeraldSoft }]}>
              <BookOpenText size={14} color={COLORS.emerald} />
            </View>
          </View>
          <Text style={styles.kpiValue}>{totalLogsCount}</Text>
          <Text style={styles.kpiSub}>
            90g odak: {recentSessions.length} oturum
          </Text>
        </View>
      </View>

      {/* 90-Day Heatmap */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>90 Günlük Isı Haritası</Text>
          <View style={styles.legendRow}>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <View
                key={lvl}
                style={[styles.legendDot, { backgroundColor: HEATMAP_COLORS[lvl] }]}
              />
            ))}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 12 }}
        >
          <View style={styles.heatmapCols}>
            {heatmapWeeks.map((week, wIdx) => (
              <View key={wIdx} style={styles.heatmapCol}>
                {week.map((day, dIdx) =>
                  day ? (
                    <Pressable
                      key={day.dateKey}
                      onPress={() => setSelectedDay(day)}
                      style={[
                        styles.heatCell,
                        { backgroundColor: HEATMAP_COLORS[day.level] },
                        selectedDay?.dateKey === day.dateKey && {
                          borderColor: COLORS.textPrimary,
                          borderWidth: 1.5,
                        },
                      ]}
                    />
                  ) : (
                    <View key={`e-${wIdx}-${dIdx}`} style={styles.heatCellEmpty} />
                  )
                )}
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={styles.heatDetailBar}>
          <Text style={styles.heatDetailText}>
            {selectedDay
              ? `${selectedDay.label}: ${
                  selectedDay.minutes > 0
                    ? `${formatMinutes(selectedDay.minutes)} (${selectedDay.sessionsCount} kayıt)`
                    : "Aktivite yok"
                }`
              : "Detay görmek için bir güne dokun"}
          </Text>
        </View>
      </View>

      {/* Category Distribution */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Kategori Dağılımı (90 Gün)</Text>
        {categoryStats.length === 0 ? (
          <Text style={styles.emptyText}>
            Grafik için çalışma günlüğü veya odak oturumu ekle.
          </Text>
        ) : (
          <View style={styles.chartRow}>
            <View style={styles.donutWrap}>
              <Svg width={120} height={120} viewBox="0 0 120 120">
                <Circle
                  cx="60"
                  cy="60"
                  r={donutRadius}
                  stroke={COLORS.elevated}
                  strokeWidth={14}
                  fill="none"
                />
                {(() => {
                  let cumulative = 0;
                  return categoryStats.map((stat) => {
                    const pct = stat.minutes / Math.max(1, totalCategoryMins);
                    const dash = pct * donutCircumference;
                    const offset = -cumulative * donutCircumference;
                    cumulative += pct;
                    return (
                      <Circle
                        key={stat.name}
                        cx="60"
                        cy="60"
                        r={donutRadius}
                        stroke={stat.color}
                        strokeWidth={14}
                        fill="none"
                        strokeDasharray={`${dash} ${donutCircumference}`}
                        strokeDashoffset={offset}
                        origin="60, 60"
                        rotation={-90}
                      />
                    );
                  });
                })()}
              </Svg>
              <View style={styles.donutCenter}>
                <Text style={styles.donutTotal}>
                  {formatMinutes(totalCategoryMins)}
                </Text>
              </View>
            </View>

            <View style={styles.legendList}>
              {categoryStats.map((item) => {
                const pct = Math.round(
                  (item.minutes * 100) / Math.max(1, totalCategoryMins)
                );
                return (
                  <View key={item.name} style={styles.catRow}>
                    <View style={styles.catLeft}>
                      <View
                        style={[styles.catDot, { backgroundColor: item.color }]}
                      />
                      <Text style={styles.catName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                    <Text style={styles.catVal}>
                      {formatMinutes(item.minutes)} ({pct}%)
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* Active Projects Preview */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Aktif Projeler</Text>
          <Pressable
            onPress={() => navigation.navigate("MainTabs")}
            style={styles.linkBtn}
          >
            <Text style={styles.linkText}>Son 3 aktif</Text>
          </Pressable>
        </View>

        {topActiveProjects.length === 0 ? (
          <Text style={styles.emptyText}>
            Henüz aktif projen yok. Projeler sekmesinden ekleyebilirsin.
          </Text>
        ) : (
          <View style={{ gap: 10, marginTop: 12 }}>
            {topActiveProjects.map((proj) => (
              <Pressable
                key={proj.id}
                onPress={() =>
                  navigation.navigate("ProjectDetail", {
                    projectId: proj.id,
                    title: proj.title,
                  })
                }
                style={({ pressed }) => [
                  styles.projPreviewCard,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.projTop}>
                  <Text style={styles.projTitle} numberOfLines={1}>
                    {proj.title}
                  </Text>
                  <View style={styles.projRight}>
                    <Text style={styles.projPct}>%{proj.progress_percent}</Text>
                    <ArrowRight size={14} color={COLORS.textMuted} />
                  </View>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${proj.progress_percent}%` },
                    ]}
                  />
                </View>
                <Text style={styles.projMeta}>
                  Güncelleme: {formatShortDate(proj.updated_at)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  centered: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  greetingRow: { marginBottom: 2 },
  greetingTitle: { fontSize: 22, fontWeight: "700", color: COLORS.textPrimary },
  greetingSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    width: "48.5%",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  kpiHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kpiLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "500" },
  kpiIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiValue: {
    marginTop: 10,
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  kpiSub: { marginTop: 6, fontSize: 11, color: COLORS.textMuted },
  progressTrack: {
    marginTop: 8,
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.elevated,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.emerald,
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  legendRow: { flexDirection: "row", gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  heatmapCols: { flexDirection: "row", gap: 4 },
  heatmapCol: { gap: 4 },
  heatCell: { width: 14, height: 14, borderRadius: 3 },
  heatCellEmpty: { width: 14, height: 14 },
  heatDetailBar: {
    marginTop: 12,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  heatDetailText: { fontSize: 12, color: COLORS.textSecondary },
  emptyText: {
    marginTop: 12,
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 14,
  },
  chartRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  donutWrap: {
    width: 120,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  donutTotal: { fontSize: 12, fontWeight: "700", color: COLORS.textPrimary },
  legendList: { flex: 1, gap: 8 },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  catLeft: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catName: { fontSize: 12, color: COLORS.textPrimary, flex: 1 },
  catVal: { fontSize: 11, color: COLORS.textSecondary, fontWeight: "600" },
  linkBtn: { paddingVertical: 2 },
  linkText: { fontSize: 12, color: COLORS.textMuted },
  projPreviewCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  projTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  projTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  projRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  projPct: { fontSize: 12, fontWeight: "700", color: COLORS.emerald },
  projMeta: { marginTop: 6, fontSize: 11, color: COLORS.textMuted },
});
