import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as Haptics from "expo-haptics";
import { supabase } from "../lib/supabase";
import { computeTodayMinutes } from "../lib/analytics";
import { Project } from "../types/database";
import { useAuth } from "./AuthContext";

export type TimerMode = "pomodoro" | "deep" | "custom";

interface FocusTimerContextValue {
  mode: TimerMode;
  customMinutes: number;
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  selectedProjectId: string;
  projects: Pick<Project, "id" | "title" | "status">[];
  todayMinutes: number;
  dailyGoalMinutes: number;
  savingSession: boolean;
  toastMessage: string | null;
  setMode: (mode: TimerMode) => void;
  setCustomMinutes: (minutes: number) => void;
  setSelectedProjectId: (projectId: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  completeEarlyAndSave: () => Promise<void>;
  refreshTimerContextData: () => Promise<void>;
  clearToast: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function getDurationForMode(mode: TimerMode, customMinutes: number): number {
  if (mode === "pomodoro") return 25 * 60;
  if (mode === "deep") return 50 * 60;
  return Math.max(1, Math.min(180, customMinutes)) * 60;
}

export function FocusTimerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile, dataVersion, bumpDataVersion, refreshProfile } =
    useAuth();

  const [mode, setModeState] = useState<TimerMode>("pomodoro");
  const [customMinutes, setCustomMinutesState] = useState(35);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projects, setProjects] = useState<
    Pick<Project, "id" | "title" | "status">[]
  >([]);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [savingSession, setSavingSession] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const targetEndMsRef = useRef<number | null>(null);
  const completingRef = useRef(false);

  const durationSeconds = getDurationForMode(mode, customMinutes);
  const dailyGoalMinutes = profile?.daily_goal_minutes ?? 120;

  const refreshTimerContextData = useCallback(async () => {
    if (!user) {
      setProjects([]);
      setTodayMinutes(0);
      return;
    }

    const windowStart = new Date();
    windowStart.setDate(windowStart.getDate() - 2);
    const windowIso = windowStart.toISOString();

    const [projRes, logsRes, sessRes] = await Promise.all([
      supabase
        .from("projects")
        .select("id, title, status")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("study_logs")
        .select("duration_minutes, logged_at")
        .eq("user_id", user.id)
        .gte("logged_at", windowIso),
      supabase
        .from("focus_sessions")
        .select("duration_minutes, completed_at")
        .eq("user_id", user.id)
        .gte("completed_at", windowIso),
    ]);

    setProjects(
      (projRes.data ?? []) as Pick<Project, "id" | "title" | "status">[]
    );
    setTodayMinutes(
      computeTodayMinutes(logsRes.data ?? [], sessRes.data ?? [])
    );
  }, [user]);

  useEffect(() => {
    void refreshTimerContextData();
  }, [dataVersion, refreshTimerContextData]);

  const persistFocusSession = useCallback(
    async (minutesToSave: number) => {
      if (!user || minutesToSave <= 0) return;

      setSavingSession(true);
      const { error } = await supabase.from("focus_sessions").insert({
        user_id: user.id,
        project_id: selectedProjectId || null,
        duration_minutes: minutesToSave,
      });
      setSavingSession(false);

      if (error) {
        setToastMessage(`Oturum kaydedilemedi: ${error.message}`);
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTodayMinutes((prev) => prev + minutesToSave);
      setToastMessage(`${minutesToSave} dakikalık odak oturumu kaydedildi!`);
      bumpDataVersion();
      void refreshProfile();
    },
    [bumpDataVersion, refreshProfile, selectedProjectId, user]
  );

  const handleTimerFinished = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;
    targetEndMsRef.current = null;
    setIsRunning(false);

    const completedMinutes = Math.max(1, Math.round(durationSeconds / 60));
    await persistFocusSession(completedMinutes);
    setRemainingSeconds(durationSeconds);
    completingRef.current = false;
  }, [durationSeconds, persistFocusSession]);

  useEffect(() => {
    if (!isRunning) return;

    if (!targetEndMsRef.current) {
      targetEndMsRef.current = Date.now() + remainingSeconds * 1000;
    }

    const interval = setInterval(() => {
      const target = targetEndMsRef.current;
      if (!target) return;
      const diffSec = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setRemainingSeconds(diffSec);
      if (diffSec <= 0) {
        clearInterval(interval);
        void handleTimerFinished();
      }
    }, 500);

    return () => clearInterval(interval);
  }, [handleTimerFinished, isRunning, remainingSeconds]);

  const setMode = useCallback(
    (nextMode: TimerMode) => {
      if (isRunning) return;
      setModeState(nextMode);
      setRemainingSeconds(getDurationForMode(nextMode, customMinutes));
    },
    [customMinutes, isRunning]
  );

  const setCustomMinutes = useCallback(
    (minutes: number) => {
      const clamped = Math.max(1, Math.min(180, Math.round(minutes) || 1));
      setCustomMinutesState(clamped);
      if (!isRunning && mode === "custom") {
        setRemainingSeconds(clamped * 60);
      }
    },
    [isRunning, mode]
  );

  const startTimer = useCallback(() => {
    if (remainingSeconds <= 0) {
      const fresh = getDurationForMode(mode, customMinutes);
      setRemainingSeconds(fresh);
      targetEndMsRef.current = Date.now() + fresh * 1000;
    } else {
      targetEndMsRef.current = Date.now() + remainingSeconds * 1000;
    }
    setToastMessage(null);
    setIsRunning(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [customMinutes, mode, remainingSeconds]);

  const pauseTimer = useCallback(() => {
    if (targetEndMsRef.current) {
      const diffSec = Math.max(
        0,
        Math.ceil((targetEndMsRef.current - Date.now()) / 1000)
      );
      setRemainingSeconds(diffSec);
    }
    targetEndMsRef.current = null;
    setIsRunning(false);
  }, []);

  const resetTimer = useCallback(() => {
    targetEndMsRef.current = null;
    setIsRunning(false);
    setRemainingSeconds(getDurationForMode(mode, customMinutes));
  }, [customMinutes, mode]);

  const completeEarlyAndSave = useCallback(async () => {
    const elapsedSeconds = durationSeconds - remainingSeconds;
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    if (elapsedMinutes < 1) {
      setToastMessage("Erken kayıt için en az 1 dakika odaklanmalısınız.");
      return;
    }
    targetEndMsRef.current = null;
    setIsRunning(false);
    await persistFocusSession(elapsedMinutes);
    setRemainingSeconds(durationSeconds);
  }, [durationSeconds, persistFocusSession, remainingSeconds]);

  const clearToast = useCallback(() => setToastMessage(null), []);

  return (
    <FocusTimerContext.Provider
      value={{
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
        refreshTimerContextData,
        clearToast,
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used within FocusTimerProvider");
  }
  return ctx;
}
