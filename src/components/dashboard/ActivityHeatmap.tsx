"use client";

import { useMemo, useState } from "react";
import { HeatmapDay } from "@/lib/analytics";
import { cn, formatMinutes } from "@/lib/utils";

interface ActivityHeatmapProps {
  days: HeatmapDay[];
}

const LEVEL_COLORS: Record<HeatmapDay["level"], string> = {
  0: "bg-zinc-900 border-zinc-800/90",
  1: "bg-emerald-950 border-emerald-900/70",
  2: "bg-emerald-800 border-emerald-700/70",
  3: "bg-emerald-600 border-emerald-500/70",
  4: "bg-emerald-400 border-emerald-300/80",
};

const WEEKDAY_LABELS = ["Pzt", "", "Çar", "", "Cum", "", "Paz"];

export function ActivityHeatmap({ days }: ActivityHeatmapProps) {
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  const { weeks, totalMinutes90d, activeDaysCount } = useMemo(() => {
    const padded: (HeatmapDay | null)[] = [];
    if (days.length > 0) {
      const firstDate = new Date(`${days[0].dateKey}T00:00:00`);
      const jsDay = firstDate.getDay(); // 0=Sun..6=Sat
      const mondayIndex = (jsDay + 6) % 7; // 0=Mon..6=Sun
      for (let i = 0; i < mondayIndex; i += 1) {
        padded.push(null);
      }
    }
    for (const day of days) {
      padded.push(day);
    }

    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      const slice = padded.slice(i, i + 7);
      while (slice.length < 7) slice.push(null);
      cols.push(slice);
    }

    const totalMins = days.reduce((acc, d) => acc + d.minutes, 0);
    const activeCount = days.filter((d) => d.minutes > 0).length;

    return {
      weeks: cols,
      totalMinutes90d: totalMins,
      activeDaysCount: activeCount,
    };
  }, [days]);

  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            90 Günlük Çalışma Isı Haritası
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Son 90 günde {activeDaysCount} aktif gün • Toplam{" "}
            {formatMinutes(totalMinutes90d)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <span>Az</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className={cn("h-3 w-3 rounded-[3px] border", LEVEL_COLORS[level])}
            />
          ))}
          <span>Çok</span>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto pb-2">
        <div className="inline-flex gap-2">
          {/* Weekday labels */}
          <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] text-zinc-500">
            {WEEKDAY_LABELS.map((label, idx) => (
              <span key={idx} className="flex h-3.5 items-center leading-none">
                {label}
              </span>
            ))}
          </div>

          {/* Grid columns (weeks) */}
          <div className="flex gap-1.5">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day, dIdx) =>
                  day ? (
                    <button
                      key={day.dateKey}
                      type="button"
                      onMouseEnter={() => setHovered(day)}
                      onFocus={() => setHovered(day)}
                      onMouseLeave={() => setHovered(null)}
                      aria-label={`${day.label}: ${day.minutes} dakika`}
                      className={cn(
                        "h-3.5 w-3.5 rounded-[3px] border transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-emerald-400",
                        LEVEL_COLORS[day.level]
                      )}
                    />
                  ) : (
                    <span key={`empty-${wIdx}-${dIdx}`} className="h-3.5 w-3.5" />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Hover / Focus Detail Bar */}
      <div className="mt-3 flex min-h-[28px] items-center justify-between rounded-xl border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-xs">
        {hovered ? (
          <>
            <span className="font-medium text-zinc-200">{hovered.label}</span>
            <span className="text-emerald-400">
              {hovered.minutes > 0
                ? `${formatMinutes(hovered.minutes)} (${hovered.sessionsCount} kayıt)`
                : "Aktivite yok"}
            </span>
          </>
        ) : (
          <span className="text-zinc-500">
            Günlük çalışma detayını görmek için karelerin üzerine gelin.
          </span>
        )}
      </div>
    </div>
  );
}
