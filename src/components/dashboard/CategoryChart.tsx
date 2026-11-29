"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CategoryStat } from "@/lib/analytics";
import { cn, formatMinutes } from "@/lib/utils";

interface CategoryChartProps {
  data: CategoryStat[];
}

export function CategoryChart({ data }: CategoryChartProps) {
  const [mounted, setMounted] = useState(false);
  const [chartType, setChartType] = useState<"donut" | "bar">("donut");

  useEffect(() => {
    setMounted(true);
  }, []);

  const totalMinutes = data.reduce((acc, item) => acc + item.minutes, 0);

  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Kategori Dağılımı (90 Gün)
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Çalışma günlükleri ve odak oturumlarının alan bazlı dağılımı
          </p>
        </div>

        <div className="flex rounded-xl border border-zinc-800 bg-[#09090b] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setChartType("donut")}
            className={cn(
              "rounded-lg px-2.5 py-1 font-medium transition",
              chartType === "donut"
                ? "bg-zinc-800 text-white"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            Pasta
          </button>
          <button
            type="button"
            onClick={() => setChartType("bar")}
            className={cn(
              "rounded-lg px-2.5 py-1 font-medium transition",
              chartType === "bar"
                ? "bg-zinc-800 text-white"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            Çubuk
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-[#09090b]/50 text-center text-sm text-zinc-500">
          Grafik verisi için ilk çalışma günlüğünü veya odak oturumunu kaydet.
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-4 md:grid-cols-12">
          <div className="h-64 w-full md:col-span-7">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "donut" ? (
                  <PieChart>
                    <Pie
                      data={data}
                      dataKey="minutes"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {data.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#09090b",
                        borderColor: "#27272a",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#f4f4f5",
                      }}
                      formatter={(value) => [
                        formatMinutes(Number(value)),
                        "Süre",
                      ]}
                    />
                  </PieChart>
                ) : (
                  <BarChart
                    data={data}
                    margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid
                      stroke="#27272a"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      axisLine={{ stroke: "#27272a" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.03)" }}
                      contentStyle={{
                        backgroundColor: "#09090b",
                        borderColor: "#27272a",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#f4f4f5",
                      }}
                      formatter={(value) => [
                        formatMinutes(Number(value)),
                        "Süre",
                      ]}
                    />
                    <Bar dataKey="minutes" radius={[6, 6, 0, 0]}>
                      {data.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-zinc-900" />
            )}
          </div>

          {/* Breakdown Legend */}
          <div className="space-y-2.5 md:col-span-5">
            {data.map((item) => {
              const pct =
                totalMinutes > 0
                  ? Math.round((item.minutes * 100) / totalMinutes)
                  : 0;
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-[#09090b] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate font-medium text-zinc-200">
                      {item.name}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-semibold text-zinc-100">
                      {formatMinutes(item.minutes)}
                    </span>
                    <span className="ml-1.5 text-zinc-500">%{pct}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
