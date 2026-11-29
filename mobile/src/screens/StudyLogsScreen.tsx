import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  BookOpenText,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { formatDateTime } from "../lib/analytics";
import { COLORS } from "../lib/theme";
import {
  CODE_LANGUAGES,
  Project,
  STUDY_CATEGORIES,
  StudyCategory,
  StudyLog,
} from "../types/database";

export function StudyLogsScreen() {
  const { user, dataVersion, bumpDataVersion } = useAuth();

  const [logs, setLogs] = useState<StudyLog[]>([]);
  const [projects, setProjects] = useState<Pick<Project, "id" | "title">[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | StudyCategory>(
    "all"
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudyLog | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<StudyCategory>("Algorithm");
  const [projectId, setProjectId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [notesMarkdown, setNotesMarkdown] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("typescript");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [logsRes, projRes] = await Promise.all([
      supabase
        .from("study_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("logged_at", { ascending: false }),
      supabase
        .from("projects")
        .select("id, title")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
    ]);

    setLogs((logsRes.data ?? []) as StudyLog[]);
    setProjects((projRes.data ?? []) as Pick<Project, "id" | "title">[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [dataVersion, loadData]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      const okCat =
        categoryFilter === "all" || log.category === categoryFilter;
      const okQ =
        !q ||
        log.title.toLowerCase().includes(q) ||
        log.notes_markdown.toLowerCase().includes(q) ||
        log.code_snippet.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [categoryFilter, logs, search]);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setCategory("Algorithm");
    setProjectId("");
    setDurationMinutes("45");
    setNotesMarkdown("");
    setCodeSnippet("");
    setCodeLanguage("typescript");
    setModalOpen(true);
  }

  function openEdit(log: StudyLog) {
    setEditing(log);
    setTitle(log.title);
    setCategory(log.category);
    setProjectId(log.project_id ?? "");
    setDurationMinutes(String(log.duration_minutes));
    setNotesMarkdown(log.notes_markdown ?? "");
    setCodeSnippet(log.code_snippet ?? "");
    setCodeLanguage(log.code_language || "typescript");
    setModalOpen(true);
  }

  async function handleSave() {
    if (!user) return;
    const trimmed = title.trim();
    if (!trimmed) {
      Alert.alert("Hata", "Başlık zorunludur.");
      return;
    }
    const mins = Math.max(1, Number(durationMinutes) || 0);

    setSaving(true);
    if (editing) {
      const { error } = await supabase
        .from("study_logs")
        .update({
          title: trimmed,
          category,
          project_id: projectId || null,
          duration_minutes: mins,
          notes_markdown: notesMarkdown,
          code_snippet: codeSnippet,
          code_language: codeLanguage,
        })
        .eq("id", editing.id)
        .eq("user_id", user.id);

      setSaving(false);
      if (error) {
        Alert.alert("Hata", error.message);
        return;
      }
    } else {
      const { error } = await supabase.from("study_logs").insert({
        user_id: user.id,
        title: trimmed,
        category,
        project_id: projectId || null,
        duration_minutes: mins,
        notes_markdown: notesMarkdown,
        code_snippet: codeSnippet,
        code_language: codeLanguage,
      });

      setSaving(false);
      if (error) {
        Alert.alert("Hata", error.message);
        return;
      }
    }

    setModalOpen(false);
    bumpDataVersion();
    void loadData();
  }

  function confirmDelete(log: StudyLog) {
    Alert.alert("Kaydı Sil", `"${log.title}" kaydını silmek istiyor musun?`, [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          if (!user) return;
          await supabase
            .from("study_logs")
            .delete()
            .eq("id", log.id)
            .eq("user_id", user.id);
          bumpDataVersion();
          void loadData();
        },
      },
    ]);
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
              placeholder="Not veya kod içinde ara..."
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <Pressable onPress={openCreate} style={styles.addBtn}>
            <Plus size={18} color="#09090b" />
            <Text style={styles.addBtnText}>Yeni</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setCategoryFilter("all")}
            style={[
              styles.filterChip,
              categoryFilter === "all" && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                categoryFilter === "all" && styles.filterTextActive,
              ]}
            >
              Tümü ({logs.length})
            </Text>
          </Pressable>

          {STUDY_CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setCategoryFilter(cat)}
              style={[
                styles.filterChip,
                categoryFilter === cat && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  categoryFilter === cat && styles.filterTextActive,
                ]}
              >
                {cat}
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
        ) : filteredLogs.length === 0 ? (
          <View style={styles.emptyBox}>
            <BookOpenText size={36} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Henüz çalışma kaydı yok</Text>
            <Text style={styles.emptySub}>
              Algoritma çözümlerini, notlarını ve kod parçacıklarını kaydet.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredLogs.map((log) => {
              const projName = log.project_id
                ? projectMap.get(log.project_id)
                : null;
              return (
                <View key={log.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.badges}>
                      <View style={styles.catBadge}>
                        <Text style={styles.catBadgeText}>{log.category}</Text>
                      </View>
                      <View style={styles.durBadge}>
                        <Clock size={11} color={COLORS.emerald} />
                        <Text style={styles.durBadgeText}>
                          {log.duration_minutes} dk
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => openEdit(log)}
                        style={styles.iconBtn}
                      >
                        <Pencil size={15} color={COLORS.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => confirmDelete(log)}
                        style={styles.iconBtn}
                      >
                        <Trash2 size={15} color={COLORS.rose} />
                      </Pressable>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{log.title}</Text>
                  <Text style={styles.metaText}>
                    {projName ? `${projName} • ` : ""}
                    {formatDateTime(log.logged_at)}
                  </Text>

                  {log.notes_markdown.trim() ? (
                    <View style={styles.notesBox}>
                      <Text style={styles.notesText}>{log.notes_markdown}</Text>
                    </View>
                  ) : null}

                  {log.code_snippet.trim() ? (
                    <View style={styles.codeBox}>
                      <Text style={styles.codeLang}>
                        {log.code_language || "typescript"}
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <Text style={styles.codeText}>{log.code_snippet}</Text>
                      </ScrollView>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Create / Edit Modal */}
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
                {editing ? "Kaydı Düzenle" : "Yeni Çalışma Kaydı"}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <X size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Başlık *</Text>
              <TextInput
                style={styles.modalInput}
                value={title}
                onChangeText={setTitle}
                placeholder="örn: Binary Search & Edge Cases"
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={styles.label}>Kategori</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {STUDY_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.filterChip,
                      category === cat && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        category === cat && styles.filterTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.label}>Süre (dakika) *</Text>
              <TextInput
                style={styles.modalInput}
                value={durationMinutes}
                onChangeText={setDurationMinutes}
                keyboardType="number-pad"
              />

              {projects.length > 0 && (
                <>
                  <Text style={styles.label}>İlişkili Proje (opsiyonel)</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => setProjectId("")}
                      style={[
                        styles.filterChip,
                        !projectId && styles.filterChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          !projectId && styles.filterTextActive,
                        ]}
                      >
                        Yok
                      </Text>
                    </Pressable>
                    {projects.map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() => setProjectId(p.id)}
                        style={[
                          styles.filterChip,
                          projectId === p.id && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            projectId === p.id && styles.filterTextActive,
                          ]}
                        >
                          {p.title}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              )}

              <Text style={styles.label}>Notlar</Text>
              <TextInput
                style={[styles.modalInput, { height: 90, textAlignVertical: "top" }]}
                value={notesMarkdown}
                onChangeText={setNotesMarkdown}
                placeholder="Öğrendiklerini buraya yaz..."
                placeholderTextColor={COLORS.textMuted}
                multiline
              />

              <Text style={styles.label}>Kod Dili & Parçacığı</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, marginBottom: 8 }}
              >
                {CODE_LANGUAGES.map((lang) => (
                  <Pressable
                    key={lang.value}
                    onPress={() => setCodeLanguage(lang.value)}
                    style={[
                      styles.filterChip,
                      codeLanguage === lang.value && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        codeLanguage === lang.value && styles.filterTextActive,
                      ]}
                    >
                      {lang.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <TextInput
                style={[
                  styles.modalInput,
                  {
                    height: 110,
                    textAlignVertical: "top",
                    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                    fontSize: 12,
                  },
                ]}
                value={codeSnippet}
                onChangeText={setCodeSnippet}
                placeholder="function solve() { ... }"
                placeholderTextColor={COLORS.textMuted}
                multiline
                autoCapitalize="none"
              />

              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator color="#09090b" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editing ? "Kaydı Güncelle" : "Günlüğe Ekle"}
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
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  filterChipActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  filterText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "600" },
  filterTextActive: { color: COLORS.emerald },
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
    justifyContent: "space-between",
    alignItems: "center",
  },
  badges: { flexDirection: "row", gap: 6 },
  catBadge: {
    borderRadius: 8,
    backgroundColor: COLORS.indigoSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  catBadgeText: { fontSize: 11, fontWeight: "600", color: "#c7d2fe" },
  durBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durBadgeText: { fontSize: 11, fontWeight: "700", color: COLORS.emerald },
  actions: { flexDirection: "row", gap: 6 },
  iconBtn: { padding: 6 },
  cardTitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  metaText: { marginTop: 3, fontSize: 11, color: COLORS.textMuted },
  notesBox: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  notesText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  codeBox: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  codeLang: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.emerald,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  codeText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    color: "#e4e4e7",
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalCard: {
    maxHeight: "90%",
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
    marginBottom: 12,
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
