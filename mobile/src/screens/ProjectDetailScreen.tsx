import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { formatDateTime, formatMinutes } from "../lib/analytics";
import { COLORS } from "../lib/theme";
import {
  FocusSession,
  Project,
  StudyLog,
  Task,
  TaskPriority,
} from "../types/database";
import { AppStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<AppStackParamList, "ProjectDetail">;

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Düşük",
  medium: "Orta",
  high: "Yüksek",
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: COLORS.textSecondary,
  medium: COLORS.indigo,
  high: COLORS.rose,
};

function computeProgress(list: Task[]): number {
  if (list.length === 0) return 0;
  const done = list.filter((t) => t.is_completed).length;
  return Math.round((done * 100) / list.length);
}

export function ProjectDetailScreen({ route, navigation }: Props) {
  const { projectId } = route.params;
  const { user, bumpDataVersion } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<
    Pick<StudyLog, "id" | "title" | "category" | "duration_minutes" | "logged_at">[]
  >([]);
  const [sessions, setSessions] = useState<
    Pick<FocusSession, "id" | "duration_minutes" | "completed_at">[]
  >([]);
  const [loading, setLoading] = useState(true);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>("medium");
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  const [adding, setAdding] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!user) return;
    const [projRes, taskRes, logRes, sessRes] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("id", projectId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("tasks")
        .select("*")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("is_completed", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("study_logs")
        .select("id, title, category, duration_minutes, logged_at")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("logged_at", { ascending: false })
        .limit(8),
      supabase
        .from("focus_sessions")
        .select("id, duration_minutes, completed_at")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(8),
    ]);

    setProject((projRes.data as Project | null) ?? null);
    setTasks((taskRes.data ?? []) as Task[]);
    setLogs(
      (logRes.data ?? []) as Pick<
        StudyLog,
        "id" | "title" | "category" | "duration_minutes" | "logged_at"
      >[]
    );
    setSessions(
      (sessRes.data ?? []) as Pick<
        FocusSession,
        "id" | "duration_minutes" | "completed_at"
      >[]
    );
    setLoading(false);
  }, [projectId, user]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const totalMinutes = useMemo(() => {
    const l = logs.reduce((acc, item) => acc + item.duration_minutes, 0);
    const f = sessions.reduce((acc, item) => acc + item.duration_minutes, 0);
    return l + f;
  }, [logs, sessions]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === "pending") return !t.is_completed;
      if (filter === "done") return t.is_completed;
      return true;
    });
  }, [filter, tasks]);

  async function handleAddTask() {
    if (!user || !project) return;
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;

    setAdding(true);
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        project_id: project.id,
        user_id: user.id,
        title: trimmed,
        priority: newTaskPriority,
      })
      .select("*")
      .single();
    setAdding(false);

    if (error) {
      Alert.alert("Hata", error.message);
      return;
    }

    const nextTasks = [data as Task, ...tasks];
    setTasks(nextTasks);
    setProject((prev) =>
      prev ? { ...prev, progress_percent: computeProgress(nextTasks) } : prev
    );
    setNewTaskTitle("");
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    bumpDataVersion();
  }

  async function handleToggleTask(task: Task) {
    if (!user || !project) return;
    const nextVal = !task.is_completed;
    const optimistic = tasks.map((t) =>
      t.id === task.id ? { ...t, is_completed: nextVal } : t
    );
    setTasks(optimistic);
    setProject({ ...project, progress_percent: computeProgress(optimistic) });
    void Haptics.selectionAsync();

    const { error } = await supabase
      .from("tasks")
      .update({ is_completed: nextVal })
      .eq("id", task.id)
      .eq("user_id", user.id);

    if (error) {
      setTasks(tasks);
      setProject(project);
      Alert.alert("Hata", error.message);
      return;
    }
    bumpDataVersion();
  }

  async function handleDeleteTask(taskId: string) {
    if (!user || !project) return;
    const remaining = tasks.filter((t) => t.id !== taskId);
    setTasks(remaining);
    setProject({ ...project, progress_percent: computeProgress(remaining) });

    await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("user_id", user.id);
    bumpDataVersion();
  }

  function handleOpenRepo() {
    if (!project?.repo_url) return;
    if (
      project.repo_url.startsWith("https://") ||
      project.repo_url.startsWith("http://")
    ) {
      void Linking.openURL(project.repo_url);
    }
  }

  function confirmDeleteProject() {
    if (!project || !user) return;
    Alert.alert("Projeyi Sil", "Bu projeyi silmek istediğine emin misin?", [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          await supabase
            .from("projects")
            .delete()
            .eq("id", project.id)
            .eq("user_id", user.id);
          bumpDataVersion();
          navigation.goBack();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.emerald} />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: COLORS.textSecondary }}>Proje bulunamadı.</Text>
      </View>
    );
  }

  const completedCount = tasks.filter((t) => t.is_completed).length;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Header Card */}
      <View style={styles.card}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>{project.title}</Text>
          <View style={styles.headerActions}>
            {project.repo_url ? (
              <Pressable onPress={handleOpenRepo} style={styles.iconBtn}>
                <ExternalLink size={17} color={COLORS.emerald} />
              </Pressable>
            ) : null}
            <Pressable onPress={confirmDeleteProject} style={styles.iconBtn}>
              <Trash2 size={17} color={COLORS.rose} />
            </Pressable>
          </View>
        </View>

        <Text style={styles.desc}>
          {project.description || "Açıklama eklenmemiş."}
        </Text>

        {project.tech_stack.length > 0 && (
          <View style={styles.tagRow}>
            {project.tech_stack.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>İlerleme</Text>
            <Text style={[styles.statVal, { color: COLORS.emerald }]}>
              %{project.progress_percent}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Görev</Text>
            <Text style={styles.statVal}>
              {completedCount}/{tasks.length}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Süre</Text>
            <Text style={[styles.statVal, { color: COLORS.indigo }]}>
              {formatMinutes(totalMinutes)}
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${project.progress_percent}%` },
            ]}
          />
        </View>
      </View>

      {/* Tasks Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Görev Yönetimi</Text>

        <View style={styles.addTaskRow}>
          <TextInput
            style={styles.taskInput}
            value={newTaskTitle}
            onChangeText={setNewTaskTitle}
            placeholder="Yeni görev ekle..."
            placeholderTextColor={COLORS.textMuted}
            onSubmitEditing={handleAddTask}
          />
          <Pressable
            onPress={handleAddTask}
            disabled={adding}
            style={styles.addTaskBtn}
          >
            {adding ? (
              <ActivityIndicator size="small" color="#09090b" />
            ) : (
              <Plus size={18} color="#09090b" />
            )}
          </Pressable>
        </View>

        <View style={styles.priorityRow}>
          {(["low", "medium", "high"] as TaskPriority[]).map((p) => (
            <Pressable
              key={p}
              onPress={() => setNewTaskPriority(p)}
              style={[
                styles.prioChip,
                newTaskPriority === p && {
                  borderColor: PRIORITY_COLORS[p],
                  backgroundColor: COLORS.bg,
                },
              ]}
            >
              <Text
                style={[
                  styles.prioText,
                  newTaskPriority === p && { color: PRIORITY_COLORS[p] },
                ]}
              >
                {PRIORITY_LABELS[p]}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.filterTabs}>
          {(
            [
              { k: "all", l: "Tümü" },
              { k: "pending", l: "Bekleyen" },
              { k: "done", l: "Tamamlanan" },
            ] as const
          ).map((tab) => (
            <Pressable
              key={tab.k}
              onPress={() => setFilter(tab.k)}
              style={[styles.tabBtn, filter === tab.k && styles.tabBtnActive]}
            >
              <Text
                style={[
                  styles.tabText,
                  filter === tab.k && styles.tabTextActive,
                ]}
              >
                {tab.l}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 8, marginTop: 12 }}>
          {filteredTasks.length === 0 ? (
            <Text style={styles.emptyText}>Bu görünümde görev yok.</Text>
          ) : (
            filteredTasks.map((task) => (
              <View key={task.id} style={styles.taskRow}>
                <Pressable
                  onPress={() => handleToggleTask(task)}
                  style={styles.taskToggle}
                >
                  {task.is_completed ? (
                    <CheckCircle2 size={20} color={COLORS.emerald} />
                  ) : (
                    <Circle size={20} color={COLORS.textMuted} />
                  )}
                  <Text
                    style={[
                      styles.taskTitle,
                      task.is_completed && styles.taskTitleDone,
                    ]}
                  >
                    {task.title}
                  </Text>
                </Pressable>

                <View style={styles.taskRight}>
                  <Text
                    style={[
                      styles.taskPrio,
                      { color: PRIORITY_COLORS[task.priority] },
                    ]}
                  >
                    {PRIORITY_LABELS[task.priority]}
                  </Text>
                  <Pressable onPress={() => handleDeleteTask(task.id)}>
                    <Trash2 size={15} color={COLORS.textMuted} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      </View>

      {/* Linked Logs */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Bağlı Çalışma Günlükleri</Text>
        {logs.length === 0 ? (
          <Text style={styles.emptyText}>Henüz bağlı çalışma logu yok.</Text>
        ) : (
          <View style={{ gap: 8, marginTop: 10 }}>
            {logs.map((l) => (
              <View key={l.id} style={styles.subItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subTitle}>{l.title}</Text>
                  <Text style={styles.subMeta}>
                    {l.category} • {formatDateTime(l.logged_at)}
                  </Text>
                </View>
                <Text style={styles.subMins}>{l.duration_minutes} dk</Text>
              </View>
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
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  headerActions: { flexDirection: "row", gap: 6 },
  iconBtn: {
    padding: 7,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  desc: { marginTop: 6, fontSize: 13, color: COLORS.textSecondary },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: {
    borderRadius: 6,
    backgroundColor: COLORS.indigoSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, color: "#c7d2fe", fontWeight: "600" },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 14 },
  statBox: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  statLabel: { fontSize: 11, color: COLORS.textMuted },
  statVal: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  progressTrack: {
    marginTop: 12,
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
  sectionTitle: { fontSize: 16, fontWeight: "700", color: COLORS.textPrimary },
  addTaskRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  taskInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  addTaskBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  priorityRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  prioChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  prioText: { fontSize: 11, color: COLORS.textMuted, fontWeight: "600" },
  filterTabs: {
    flexDirection: "row",
    gap: 6,
    marginTop: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 10,
  },
  tabBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tabBtnActive: { backgroundColor: COLORS.emeraldSoft },
  tabText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "600" },
  tabTextActive: { color: COLORS.emerald },
  emptyText: {
    marginTop: 10,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 10,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  taskToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  taskTitle: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  taskTitleDone: {
    color: COLORS.textMuted,
    textDecorationLine: "line-through",
  },
  taskRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  taskPrio: { fontSize: 11, fontWeight: "600" },
  subItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  subTitle: { fontSize: 13, fontWeight: "600", color: COLORS.textPrimary },
  subMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  subMins: { fontSize: 12, fontWeight: "700", color: COLORS.emerald },
});
