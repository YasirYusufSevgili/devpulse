import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ArrowRight,
  FolderGit2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { formatShortDate } from "../lib/analytics";
import { COLORS } from "../lib/theme";
import { Project, ProjectStatus, Task } from "../types/database";
import { AppStackParamList } from "../navigation/RootNavigator";

interface ProjectWithCounts extends Project {
  totalTasks: number;
  completedTasks: number;
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "Aktif",
  paused: "Duraklatıldı",
  completed: "Tamamlandı",
};

export function ProjectsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user, dataVersion, bumpDataVersion } = useAuth();

  const [projects, setProjects] = useState<ProjectWithCounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [techInput, setTechInput] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    const [projRes, taskRes] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("id, project_id, is_completed")
        .eq("user_id", user.id),
    ]);

    const rawProjects = (projRes.data ?? []) as Project[];
    const tasks = (taskRes.data ?? []) as Pick<
      Task,
      "id" | "project_id" | "is_completed"
    >[];

    const map = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      const curr = map.get(t.project_id) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (t.is_completed) curr.done += 1;
      map.set(t.project_id, curr);
    }

    setProjects(
      rawProjects.map((p) => {
        const c = map.get(p.id) ?? { total: 0, done: 0 };
        return { ...p, totalTasks: c.total, completedTasks: c.done };
      })
    );
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadProjects();
  }, [dataVersion, loadProjects]);

  useFocusEffect(
    useCallback(() => {
      void loadProjects();
    }, [loadProjects])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadProjects();
    setRefreshing(false);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const okStatus = statusFilter === "all" || p.status === statusFilter;
      const okQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tech_stack.some((t) => t.toLowerCase().includes(q));
      return okStatus && okQuery;
    });
  }, [projects, search, statusFilter]);

  function openCreateModal() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setRepoUrl("");
    setStatus("active");
    setTechStack([]);
    setTechInput("");
    setModalOpen(true);
  }

  function openEditModal(project: Project) {
    setEditing(project);
    setTitle(project.title);
    setDescription(project.description ?? "");
    setRepoUrl(project.repo_url ?? "");
    setStatus(project.status);
    setTechStack(project.tech_stack ?? []);
    setTechInput("");
    setModalOpen(true);
  }

  function addTechTag() {
    const val = techInput.trim();
    if (!val) return;
    if (!techStack.some((t) => t.toLowerCase() === val.toLowerCase())) {
      setTechStack((prev) => [...prev, val]);
    }
    setTechInput("");
  }

  async function handleSaveProject() {
    if (!user) return;
    const trimmed = title.trim();
    if (!trimmed) {
      Alert.alert("Hata", "Proje başlığı zorunludur.");
      return;
    }

    const finalTags = [...techStack];
    if (techInput.trim()) {
      const pending = techInput.trim();
      if (!finalTags.some((t) => t.toLowerCase() === pending.toLowerCase())) {
        finalTags.push(pending);
      }
    }

    setSaving(true);
    if (editing) {
      const { error } = await supabase
        .from("projects")
        .update({
          title: trimmed,
          description: description.trim(),
          repo_url: repoUrl.trim() || null,
          status,
          tech_stack: finalTags,
        })
        .eq("id", editing.id)
        .eq("user_id", user.id);

      setSaving(false);
      if (error) {
        Alert.alert("Hata", error.message);
        return;
      }
    } else {
      const { error } = await supabase.from("projects").insert({
        user_id: user.id,
        title: trimmed,
        description: description.trim(),
        repo_url: repoUrl.trim() || null,
        status,
        tech_stack: finalTags,
      });

      setSaving(false);
      if (error) {
        Alert.alert("Hata", error.message);
        return;
      }
    }

    setModalOpen(false);
    bumpDataVersion();
    void loadProjects();
  }

  function confirmDelete(project: Project) {
    Alert.alert(
      "Projeyi Sil",
      `"${project.title}" projesini ve tüm görevlerini silmek istiyor musun?`,
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: async () => {
            if (!user) return;
            await supabase
              .from("projects")
              .delete()
              .eq("id", project.id)
              .eq("user_id", user.id);
            bumpDataVersion();
            void loadProjects();
          },
        },
      ]
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.emerald}
          />
        }
      >
        <View style={styles.topRow}>
          <View style={styles.searchWrap}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Proje veya teknoloji ara..."
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <Pressable onPress={openCreateModal} style={styles.addBtn}>
            <Plus size={18} color="#09090b" />
            <Text style={styles.addBtnText}>Yeni</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(["all", "active", "paused", "completed"] as const).map((s) => (
            <Pressable
              key={s}
              onPress={() => setStatusFilter(s)}
              style={[
                styles.filterChip,
                statusFilter === s && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  statusFilter === s && styles.filterChipTextActive,
                ]}
              >
                {s === "all" ? "Tümü" : STATUS_LABELS[s]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={COLORS.emerald}
            style={{ marginTop: 40 }}
          />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <FolderGit2 size={36} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>
              {projects.length === 0
                ? "Henüz proje oluşturmadın"
                : "Sonuç bulunamadı"}
            </Text>
            <Text style={styles.emptySub}>
              İlk yazılım projeni ekleyip görevlerini takip etmeye başla.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filtered.map((project) => (
              <Pressable
                key={project.id}
                onPress={() =>
                  navigation.navigate("ProjectDetail", {
                    projectId: project.id,
                    title: project.title,
                  })
                }
                style={({ pressed }) => [
                  styles.card,
                  pressed && { borderColor: COLORS.borderLight },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusBadgeText}>
                      {STATUS_LABELS[project.status]}
                    </Text>
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable
                      onPress={() => openEditModal(project)}
                      style={styles.iconBtn}
                    >
                      <Pencil size={15} color={COLORS.textSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDelete(project)}
                      style={styles.iconBtn}
                    >
                      <Trash2 size={15} color={COLORS.rose} />
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{project.title}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {project.description || "Açıklama eklenmemiş."}
                </Text>

                {project.tech_stack.length > 0 && (
                  <View style={styles.tagRow}>
                    {project.tech_stack.slice(0, 5).map((tag) => (
                      <View key={tag} style={styles.tag}>
                        <Text style={styles.tagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.progressHeader}>
                  <Text style={styles.taskCountText}>
                    Görev: {project.completedTasks}/{project.totalTasks}
                  </Text>
                  <Text style={styles.pctText}>%{project.progress_percent}</Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${project.progress_percent}%` },
                    ]}
                  />
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.dateText}>
                    {formatShortDate(project.updated_at)}
                  </Text>
                  <View style={styles.detailLink}>
                    <Text style={styles.detailLinkText}>Görevler</Text>
                    <ArrowRight size={13} color={COLORS.indigo} />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Create / Edit Project Modal */}
      <Modal
        visible={modalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? "Projeyi Düzenle" : "Yeni Proje"}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <X size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Proje Başlığı *</Text>
              <TextInput
                style={styles.modalInput}
                value={title}
                onChangeText={setTitle}
                placeholder="örn: DevPulse CLI"
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={styles.label}>Açıklama</Text>
              <TextInput
                style={[styles.modalInput, { height: 84, textAlignVertical: "top" }]}
                value={description}
                onChangeText={setDescription}
                placeholder="Projenin amacı ve hedefleri..."
                placeholderTextColor={COLORS.textMuted}
                multiline
              />

              <Text style={styles.label}>GitHub Repo URL</Text>
              <TextInput
                style={styles.modalInput}
                value={repoUrl}
                onChangeText={setRepoUrl}
                placeholder="https://github.com/..."
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
              />

              <Text style={styles.label}>Durum</Text>
              <View style={styles.statusPicker}>
                {(["active", "paused", "completed"] as ProjectStatus[]).map(
                  (st) => (
                    <Pressable
                      key={st}
                      onPress={() => setStatus(st)}
                      style={[
                        styles.statusOption,
                        status === st && styles.statusOptionActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusOptionText,
                          status === st && styles.statusOptionTextActive,
                        ]}
                      >
                        {STATUS_LABELS[st]}
                      </Text>
                    </Pressable>
                  )
                )}
              </View>

              <Text style={styles.label}>Teknoloji Etiketleri</Text>
              <View style={styles.techAddRow}>
                <TextInput
                  style={[styles.modalInput, { flex: 1 }]}
                  value={techInput}
                  onChangeText={setTechInput}
                  placeholder="TypeScript, React Native..."
                  placeholderTextColor={COLORS.textMuted}
                  onSubmitEditing={addTechTag}
                />
                <Pressable onPress={addTechTag} style={styles.techAddBtn}>
                  <Text style={styles.techAddBtnText}>Ekle</Text>
                </Pressable>
              </View>

              {techStack.length > 0 && (
                <View style={styles.tagRow}>
                  {techStack.map((tag) => (
                    <Pressable
                      key={tag}
                      onPress={() =>
                        setTechStack((prev) => prev.filter((t) => t !== tag))
                      }
                      style={[styles.tag, { flexDirection: "row", gap: 4, alignItems: "center" }]}
                    >
                      <Text style={styles.tagText}>{tag}</Text>
                      <X size={11} color={COLORS.textSecondary} />
                    </Pressable>
                  ))}
                </View>
              )}

              <Pressable
                onPress={handleSaveProject}
                disabled={saving}
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator color="#09090b" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editing ? "Değişiklikleri Kaydet" : "Projeyi Oluştur"}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topRow: { flexDirection: "row", gap: 10 },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
  },
  addBtnText: { color: "#09090b", fontWeight: "700", fontSize: 14 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  filterChipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "600" },
  filterChipTextActive: { color: COLORS.emerald },
  emptyBox: {
    marginTop: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.border,
    padding: 36,
    alignItems: "center",
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  emptySub: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusBadge: {
    borderRadius: 8,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusBadgeText: { fontSize: 11, fontWeight: "600", color: COLORS.emerald },
  cardActions: { flexDirection: "row", gap: 6 },
  iconBtn: { padding: 6 },
  cardTitle: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  cardDesc: { marginTop: 4, fontSize: 13, color: COLORS.textSecondary },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: {
    backgroundColor: COLORS.elevated,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: "500" },
  progressHeader: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  taskCountText: { fontSize: 12, color: COLORS.textSecondary },
  pctText: { fontSize: 12, fontWeight: "700", color: COLORS.emerald },
  progressTrack: {
    marginTop: 6,
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.elevated,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.emerald,
  },
  cardFooter: {
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: { fontSize: 11, color: COLORS.textMuted },
  detailLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  detailLinkText: { fontSize: 12, fontWeight: "600", color: COLORS.indigo },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalCard: {
    maxHeight: "88%",
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: COLORS.textPrimary },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  statusPicker: { flexDirection: "row", gap: 8 },
  statusOption: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingVertical: 10,
    alignItems: "center",
  },
  statusOptionActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  statusOptionText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "600" },
  statusOptionTextActive: { color: COLORS.emerald },
  techAddRow: { flexDirection: "row", gap: 8 },
  techAddBtn: {
    backgroundColor: COLORS.elevated,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  techAddBtnText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: "600" },
  saveBtn: {
    marginTop: 22,
    marginBottom: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { color: "#09090b", fontSize: 15, fontWeight: "700" },
});
