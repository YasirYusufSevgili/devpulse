"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Project } from "@/types/database";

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
  statusMessage: string | null;
  setMode: (mode: TimerMode) => void;
  setCustomMinutes: (minutes: number) => void;
  setSelectedProjectId: (projectId: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  completeEarlyAndSave: () => Promise<void>;
  adjustTodayMinutes: (delta: number) => void;
  clearStatusMessage: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function getDurationForMode(mode: TimerMode, customMinutes: number): number {
  if (mode === "pomodoro") return 25 * 60;
  if (mode === "deep") return 50 * 60;
  return Math.max(1, Math.min(180, customMinutes)) * 60;
}

function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Ignore audio errors if browser blocks autoplay
  }
}

export function FocusTimerProvider({
  children,
  userId,
  projects,
  initialTodayMinutes,
  dailyGoalMinutes,
}: {
  children: React.ReactNode;
  userId: string | null;
  projects: Pick<Project, "id" | "title" | "status">[];
  initialTodayMinutes: number;
  dailyGoalMinutes: number;
}) {
  const router = useRouter();
  const [mode, setModeState] = useState<TimerMode>("pomodoro");
  const [customMinutes, setCustomMinutesState] = useState<number>(35);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [todayMinutes, setTodayMinutes] = useState<number>(initialTodayMinutes);
  const [savingSession, setSavingSession] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const targetEndMsRef = useRef<number | null>(null);
  const completingRef = useRef<boolean>(false);

  useEffect(() => {
    setTodayMinutes(initialTodayMinutes);
  }, [initialTodayMinutes]);

  const durationSeconds = getDurationForMode(mode, customMinutes);

  const persistFocusSession = useCallback(
    async (minutesToSave: number) => {
      if (!userId || minutesToSave <= 0) return;
      const supabase = createClient();
      if (!supabase) return;

      setSavingSession(true);
      const { error } = await supabase.from("focus_sessions").insert({
        user_id: userId,
        project_id: selectedProjectId || null,
        duration_minutes: minutesToSave,
      });

      setSavingSession(false);

      if (error) {
        setStatusMessage(`Oturum kaydedilemedi: ${error.message}`);
        return;
      }

      setTodayMinutes((prev) => prev + minutesToSave);
      setStatusMessage(
        `${minutesToSave} dakikalık odak oturumu veritabanına kaydedildi.`
      );
      router.refresh();
    },
    [router, selectedProjectId, userId]
  );

  const handleTimerFinished = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;
    targetEndMsRef.current = null;
    setIsRunning(false);
    playCompletionChime();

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

    const interval = window.setInterval(() => {
      const target = targetEndMsRef.current;
      if (!target) return;
      const diffSec = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setRemainingSeconds(diffSec);
      if (diffSec <= 0) {
        window.clearInterval(interval);
        void handleTimerFinished();
      }
    }, 500);

    return () => window.clearInterval(interval);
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
    setStatusMessage(null);
    setIsRunning(true);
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
      setStatusMessage("Erken kayıt için en az 1 dakika çalışmış olmalısınız.");
      return;
    }
    targetEndMsRef.current = null;
    setIsRunning(false);
    await persistFocusSession(elapsedMinutes);
    setRemainingSeconds(durationSeconds);
  }, [durationSeconds, persistFocusSession, remainingSeconds]);

  const adjustTodayMinutes = useCallback((delta: number) => {
    setTodayMinutes((prev) => Math.max(0, prev + delta));
  }, []);

  const clearStatusMessage = useCallback(() => {
    setStatusMessage(null);
  }, []);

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
        statusMessage,
        setMode,
        setCustomMinutes,
        setSelectedProjectId,
        startTimer,
        pauseTimer,
        resetTimer,
        completeEarlyAndSave,
        adjustTodayMinutes,
        clearStatusMessage,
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
