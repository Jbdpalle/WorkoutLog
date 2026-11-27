"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settings } from "@prisma/client";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { WeightUnit } from "@/lib/weight";
import type { WaistUnit } from "@/lib/waist";

interface Props {
  settings: Settings;
}

export function SettingsClient({ settings }: Props) {
  const router = useRouter();
  const [waterGoal, setWaterGoal] = useState(settings.waterGoalMl);
  const [sleepGoal, setSleepGoal] = useState(settings.sleepGoalHrs);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>((settings.weightUnit as WeightUnit) ?? "kg");
  const [waistUnit, setWaistUnit] = useState<WaistUnit>((settings.waistUnit as WaistUnit) ?? "cm");
  const [busy, setBusy] = useState(false);

  async function save(patch: Record<string, unknown>) {
    setBusy(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          App-wide preferences. For a specific person's name or height, use the People page.
        </p>
      </div>

      <div className="card flex flex-col gap-2">
        <p className="label">Appearance</p>
        <ThemeToggle />
        <p className="text-xs text-slate-400">
          "System" follows your phone or browser's own light/dark setting. This choice is saved on
          this device only — each device can have its own.
        </p>
      </div>

      <div className="card flex flex-col gap-3">
        <p className="label">Goals</p>
        <div className="flex items-center gap-2">
          <label className="w-32 text-sm text-slate-600 dark:text-slate-300">Water (ml/day)</label>
          <input
            type="number"
            className="input w-28"
            value={waterGoal}
            onChange={(e) => setWaterGoal(Number(e.target.value))}
            onBlur={() => save({ waterGoalMl: waterGoal })}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="w-32 text-sm text-slate-600 dark:text-slate-300">Sleep (hrs/night)</label>
          <input
            type="number"
            step="0.5"
            className="input w-28"
            value={sleepGoal}
            onChange={(e) => setSleepGoal(Number(e.target.value))}
            onBlur={() => save({ sleepGoalHrs: sleepGoal })}
          />
        </div>
      </div>

      <div className="card flex flex-col gap-3">
        <p className="label">Units</p>
        <div className="flex items-center gap-2">
          <label className="w-32 text-sm text-slate-600 dark:text-slate-300">Weight</label>
          <div className="flex gap-1">
            {(["kg", "lbs"] as WeightUnit[]).map((u) => (
              <button
                key={u}
                className={weightUnit === u ? "btn-primary px-3 py-1" : "btn-secondary px-3 py-1"}
                disabled={busy}
                onClick={() => {
                  setWeightUnit(u);
                  save({ weightUnit: u });
                }}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="w-32 text-sm text-slate-600 dark:text-slate-300">Waist</label>
          <div className="flex gap-1">
            {(["cm", "in"] as WaistUnit[]).map((u) => (
              <button
                key={u}
                className={waistUnit === u ? "btn-primary px-3 py-1" : "btn-secondary px-3 py-1"}
                disabled={busy}
                onClick={() => {
                  setWaistUnit(u);
                  save({ waistUnit: u });
                }}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
