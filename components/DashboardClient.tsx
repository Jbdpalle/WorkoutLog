"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Settings, WaterLog, SleepLog, WorkoutLog, Exercise, Person, WeightLog, HabitLog, FoodLog } from "@prisma/client";
import { MEAL_SLOTS, MEAL_SLOT_LABELS, PRESET_FOODS, calorieNote, type MealSlot } from "@/lib/food";
import type { DayPlan } from "@/lib/program";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dayKey, firstNumber, lastNDayKeys, shortLabel } from "@/lib/dates";
import { displayToKg, kgToDisplay, type WeightUnit } from "@/lib/weight";
import { calcBmi, bmiCategory } from "@/lib/bmi";

type WorkoutWithExercises = WorkoutLog & { exercises: Exercise[] };

interface Props {
  settings: Settings;
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  recentWorkouts: WorkoutWithExercises[];
  todayWaterMl: number;
  todaySleep: SleepLog | null;
  programInfo: { elapsedDays: number; dayInCycle: number; cycleNumber: number; phase: { label: string; guidance?: string } };
  weeklyPlan: DayPlan;
  people: Person[];
  weightLogs: WeightLog[];
  habitLogs: HabitLog[];
  foodLogs: FoodLog[];
}

const PLAN_COPY: Record<DayPlan["type"], string> = {
  A: "Workout A",
  B: "Workout B",
  REST: "Rest day",
  MOBILITY: "Mobility day",
};

const PERSON_COLORS = ["#3b82f6", "#f97316", "#10b981", "#ec4899", "#8b5cf6", "#eab308"];

type HabitKey = "trained" | "protein" | "dinnerBy7" | "noTakeout" | "sleptWell";

const HABIT_FIELDS: { key: HabitKey; label: string }[] = [
  { key: "trained", label: "Trained / walked" },
  { key: "protein", label: "Protein every meal" },
  { key: "dinnerBy7", label: "Dinner by 7" },
  { key: "noTakeout", label: "No unplanned takeout" },
  { key: "sleptWell", label: "7+ hrs sleep" },
];

function habitScore(log: HabitLog | undefined): number {
  if (!log) return 0;
  return HABIT_FIELDS.reduce((n, f) => n + (log[f.key] ? 1 : 0), 0);
}

export function DashboardClient({
  settings,
  waterLogs,
  sleepLogs,
  recentWorkouts,
  todayWaterMl,
  todaySleep,
  programInfo,
  weeklyPlan,
  people,
  weightLogs,
  habitLogs,
  foodLogs,
}: Props) {
  const router = useRouter();
  const [waterGoal, setWaterGoal] = useState(settings.waterGoalMl);
  const [sleepGoal, setSleepGoal] = useState(settings.sleepGoalHrs);
  const [busy, setBusy] = useState(false);
  const [sleepInput, setSleepInput] = useState(todaySleep ? String(todaySleep.hours) : "");

  const defaultPerson = people.find((p) => p.isDefault) ?? people[0];
  const [selectedPersonId, setSelectedPersonId] = useState(defaultPerson?.id ?? "");
  const [weightInput, setWeightInput] = useState("");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>((settings.weightUnit as WeightUnit) ?? "kg");

  const waterChartData = useMemo(() => {
    const keys = lastNDayKeys(14);
    const totals = new Map<string, number>();
    for (const log of waterLogs) {
      const k = dayKey(log.date);
      totals.set(k, (totals.get(k) ?? 0) + log.amountMl);
    }
    return keys.map((k) => ({ day: shortLabel(k), ml: totals.get(k) ?? 0 }));
  }, [waterLogs]);

  const sleepChartData = useMemo(() => {
    const keys = lastNDayKeys(14);
    const byDay = new Map<string, number>();
    for (const log of sleepLogs) {
      byDay.set(dayKey(log.date), log.hours);
    }
    return keys.map((k) => ({ day: shortLabel(k), hours: byDay.get(k) ?? 0 }));
  }, [sleepLogs]);

  const pushupTrend = useMemo(() => {
    return [...recentWorkouts]
      .reverse()
      .map((w) => {
        // Round 1's Push-ups (for the selected person) as the trend line's value.
        const pushups = w.exercises.find(
          (e) => e.name === "Push-ups" && e.round === 1 && e.personId === selectedPersonId
        );
        const reps = firstNumber(pushups?.actualReps) ?? firstNumber(pushups?.targetReps);
        return {
          day: shortLabel(dayKey(w.date)),
          reps: reps ?? 0,
        };
      })
      .filter((d) => d.reps > 0);
  }, [recentWorkouts, selectedPersonId]);

  const weightChartData = useMemo(() => {
    const days = lastNDayKeys(30);
    const byDay = new Map<string, Record<string, number>>();
    for (const log of weightLogs) {
      const person = people.find((p) => p.id === log.personId);
      if (!person) continue;
      const k = dayKey(log.date);
      if (!byDay.has(k)) byDay.set(k, {});
      byDay.get(k)![person.name] = Number(kgToDisplay(log.weightKg, weightUnit).toFixed(1));
    }
    return days.map((k) => ({ day: shortLabel(k), ...(byDay.get(k) ?? {}) }));
  }, [weightLogs, people, weightUnit]);

  const latestWeightByPerson = useMemo(() => {
    const map = new Map<string, WeightLog>();
    for (const log of weightLogs) {
      const existing = map.get(log.personId);
      if (!existing || new Date(log.date) > new Date(existing.date)) map.set(log.personId, log);
    }
    return map;
  }, [weightLogs]);

  const todayKey = dayKey(new Date());
  const yesterdayKey = dayKey(new Date(Date.now() - 86_400_000));
  const todayHabit = habitLogs.find((h) => h.personId === selectedPersonId && dayKey(h.date) === todayKey);
  const yesterdayHabit = habitLogs.find((h) => h.personId === selectedPersonId && dayKey(h.date) === yesterdayKey);
  const todayScore = habitScore(todayHabit);
  const showMissTwiceWarning = habitScore(yesterdayHabit) < 4 && todayScore < 4;

  const [mealSlot, setMealSlot] = useState<MealSlot>("breakfast");
  const [foodMode, setFoodMode] = useState<"preset" | "custom">("preset");
  const [presetChoice, setPresetChoice] = useState(PRESET_FOODS.breakfast[0]?.name ?? "");
  const [customName, setCustomName] = useState("");
  const [customCalories, setCustomCalories] = useState("");

  const todayFoodLogs = useMemo(
    () => foodLogs.filter((f) => f.personId === selectedPersonId && dayKey(f.date) === todayKey),
    [foodLogs, selectedPersonId, todayKey]
  );
  const todayCalories = todayFoodLogs.reduce((sum, f) => sum + (f.calories ?? 0), 0);

  async function logFood() {
    if (!selectedPersonId) return;
    const isCustom = foodMode === "custom";
    const name = isCustom ? customName.trim() : presetChoice;
    if (!name) return;
    const preset = PRESET_FOODS[mealSlot].find((p) => p.name === presetChoice);
    const calories = isCustom
      ? customCalories.trim() === "" ? null : Number(customCalories)
      : preset?.calories ?? null;
    setBusy(true);
    try {
      await fetch("/api/food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId: selectedPersonId, mealSlot, name, calories, isCustom }),
      });
      setCustomName("");
      setCustomCalories("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function addWater(amountMl: number) {
    setBusy(true);
    try {
      await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountMl }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveWaterGoal() {
    setBusy(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waterGoalMl: waterGoal }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveSleep() {
    const hours = Number(sleepInput);
    if (!Number.isFinite(hours) || hours < 0) return;
    setBusy(true);
    try {
      if (todaySleep) {
        await fetch("/api/sleep", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: todaySleep.id, hours }),
        });
      } else {
        await fetch("/api/sleep", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hours }),
        });
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveSleepGoal() {
    setBusy(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sleepGoalHrs: sleepGoal }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function logWeight() {
    const value = Number(weightInput);
    if (!Number.isFinite(value) || value <= 0 || !selectedPersonId) return;
    setBusy(true);
    try {
      await fetch("/api/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId: selectedPersonId, weightKg: displayToKg(value, weightUnit) }),
      });
      setWeightInput("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleHabit(key: HabitKey) {
    if (!selectedPersonId) return;
    setBusy(true);
    try {
      await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId: selectedPersonId, [key]: !(todayHabit?.[key] ?? false) }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveWeightUnit(unit: WeightUnit) {
    setWeightUnit(unit);
    setBusy(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weightUnit: unit }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function startProgramToday() {
    setBusy(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programStartDate: new Date().toISOString() }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function restartProgram() {
    if (
      !confirm(
        "Restart the program at Day 1 today? This only resets which phase/day you're on — all your logged workouts, water, sleep, weight, and habits stay exactly as they are."
      )
    ) {
      return;
    }
    await startProgramToday();
  }

  const waterPct = Math.min(100, Math.round((todayWaterMl / Math.max(1, waterGoal)) * 100));

  return (
    <div className="flex flex-col gap-6">
      {/* Program banner */}
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label">Program</p>
          <p className="text-lg font-semibold">
            {settings.programStartDate ? (
              <>
                Day {programInfo.dayInCycle} of 70 — {programInfo.phase.label}
                {programInfo.cycleNumber > 1 ? ` (cycle ${programInfo.cycleNumber})` : ""}
              </>
            ) : (
              "Program not started"
            )}
          </p>
          {programInfo.phase.guidance && (
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              {programInfo.phase.guidance}
            </p>
          )}
          {settings.programStartDate && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Today ({weeklyPlan.weekday}) — <span className="font-medium">{PLAN_COPY[weeklyPlan.type]}</span>
            </p>
          )}
        </div>
        {settings.programStartDate ? (
          <div className="flex items-center gap-2">
            <Link
              href={weeklyPlan.type === "A" || weeklyPlan.type === "B" ? `/workout/new?type=${weeklyPlan.type}` : "/workout/new"}
              className="btn-primary"
            >
              {weeklyPlan.type === "A" || weeklyPlan.type === "B"
                ? `Log ${PLAN_COPY[weeklyPlan.type]} →`
                : "Log a workout anyway →"}
            </Link>
            <button className="btn-secondary text-xs" onClick={restartProgram} disabled={busy}>
              Restart (Day 1 today)
            </button>
          </div>
        ) : (
          <button className="btn-primary" onClick={startProgramToday} disabled={busy}>
            Start program today
          </button>
        )}
      </div>

      {/* Water + Sleep cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between">
            <p className="label">💧 Water today</p>
            <span className="text-xs text-slate-500">{waterPct}% of goal</span>
          </div>
          <p className="text-2xl font-bold text-water">{todayWaterMl} ml</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-water transition-all"
              style={{ width: `${waterPct}%` }}
            />
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn-secondary" disabled={busy} onClick={() => addWater(250)}>
              +250 ml
            </button>
            <button className="btn-secondary" disabled={busy} onClick={() => addWater(500)}>
              +500 ml
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <label className="text-slate-500">Daily goal (ml)</label>
            <input
              type="number"
              className="input w-24 py-1"
              value={waterGoal}
              onChange={(e) => setWaterGoal(Number(e.target.value))}
              onBlur={saveWaterGoal}
            />
          </div>
        </div>

        <div className="card">
          <p className="label">😴 Sleep last night</p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.25"
              className="input w-24"
              placeholder="hours"
              value={sleepInput}
              onChange={(e) => setSleepInput(e.target.value)}
            />
            <button className="btn-primary" disabled={busy} onClick={saveSleep}>
              Save
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <label className="text-slate-500">Goal (hrs)</label>
            <input
              type="number"
              step="0.5"
              className="input w-20 py-1"
              value={sleepGoal}
              onChange={(e) => setSleepGoal(Number(e.target.value))}
              onBlur={saveSleepGoal}
            />
          </div>
        </div>
      </div>

      {/* Today's Habits */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label">
            ✅ Today's habits
            {people.length > 1 && people.find((p) => p.id === selectedPersonId)
              ? ` — ${people.find((p) => p.id === selectedPersonId)!.name}`
              : ""}
          </p>
          <span className="text-xs text-slate-500">{todayScore}/5</span>
        </div>
        {people.length > 1 && (
          <p className="mt-1 text-xs text-slate-500">Switch person using the selector in the Weight card below.</p>
        )}
        {showMissTwiceWarning && (
          <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            ⚠️ Yesterday was a partial day — never miss twice. Get today to 4/5.
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {HABIT_FIELDS.map((f) => {
            const checked = Boolean(todayHabit?.[f.key]);
            return (
              <button
                key={f.key}
                className={checked ? "btn-primary" : "btn-secondary"}
                disabled={busy}
                onClick={() => toggleHabit(f.key)}
              >
                {checked ? "✓ " : ""}
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Weight */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label">⚖️ Weight</p>
          <div className="flex gap-1 text-xs">
            {(["kg", "lbs"] as WeightUnit[]).map((u) => (
              <button
                key={u}
                className={weightUnit === u ? "btn-primary px-2 py-1" : "btn-secondary px-2 py-1"}
                onClick={() => saveWeightUnit(u)}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            className="input w-auto"
            value={selectedPersonId}
            onChange={(e) => setSelectedPersonId(e.target.value)}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.1"
            className="input w-28"
            placeholder={weightUnit}
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
          />
          <button className="btn-primary" disabled={busy || !weightInput} onClick={logWeight}>
            Log
          </button>
        </div>
        {latestWeightByPerson.get(selectedPersonId) && (
          <p className="mt-2 text-xs text-slate-500">
            Last recorded: {kgToDisplay(latestWeightByPerson.get(selectedPersonId)!.weightKg, weightUnit).toFixed(1)}{" "}
            {weightUnit} on{" "}
            {new Date(latestWeightByPerson.get(selectedPersonId)!.date).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </p>
        )}
        {(() => {
          const person = people.find((p) => p.id === selectedPersonId);
          const latest = latestWeightByPerson.get(selectedPersonId);
          if (!person?.heightCm || !latest) return null;
          const bmi = calcBmi(latest.weightKg, person.heightCm);
          return (
            <p className="mt-1 text-xs text-slate-500">
              BMI: {bmi.toFixed(1)} ({bmiCategory(bmi)}) — a rough proxy, not body fat %
            </p>
          );
        })()}
        {!people.find((p) => p.id === selectedPersonId)?.heightCm && (
          <p className="mt-1 text-xs text-slate-400">
            Add a height on the People page to see BMI here.
          </p>
        )}
      </div>

      {/* Food */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label">🍽️ Food</p>
          <span className="text-xs text-slate-500">{todayCalories} kcal today</span>
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          <select
            className="input w-auto"
            value={mealSlot}
            onChange={(e) => {
              const slot = e.target.value as MealSlot;
              setMealSlot(slot);
              setPresetChoice(PRESET_FOODS[slot][0]?.name ?? "");
            }}
          >
            {MEAL_SLOTS.map((s) => (
              <option key={s} value={s}>
                {MEAL_SLOT_LABELS[s]}
              </option>
            ))}
          </select>
          <div className="flex gap-1 text-xs">
            <button
              className={foodMode === "preset" ? "btn-primary px-2 py-1" : "btn-secondary px-2 py-1"}
              onClick={() => setFoodMode("preset")}
            >
              From Playbook
            </button>
            <button
              className={foodMode === "custom" ? "btn-primary px-2 py-1" : "btn-secondary px-2 py-1"}
              onClick={() => setFoodMode("custom")}
            >
              Something else
            </button>
          </div>
        </div>

        {foodMode === "preset" ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              className="input"
              value={presetChoice}
              onChange={(e) => setPresetChoice(e.target.value)}
            >
              {PRESET_FOODS[mealSlot].map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name} (~{f.calories} kcal)
                </option>
              ))}
            </select>
            <button className="btn-primary" disabled={busy} onClick={logFood}>
              Log
            </button>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              className="input"
              placeholder="What did you eat?"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <input
              type="number"
              className="input w-28"
              placeholder="kcal (optional)"
              value={customCalories}
              onChange={(e) => setCustomCalories(e.target.value)}
            />
            <button className="btn-primary" disabled={busy || !customName.trim()} onClick={logFood}>
              Log
            </button>
          </div>
        )}

        <p className="mt-2 text-xs text-slate-400">
          {foodMode === "preset" ? calorieNote() : "Calories here are only whatever you estimate yourself — there's no food database behind this app."}
        </p>

        {todayFoodLogs.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-xs text-slate-500">
            {todayFoodLogs.map((f) => (
              <li key={f.id} className="flex justify-between gap-2">
                <span>
                  {MEAL_SLOT_LABELS[f.mealSlot as MealSlot] ?? f.mealSlot} — {f.name}
                </span>
                <span>{f.calories != null ? `~${f.calories} kcal` : "—"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card">
          <p className="label mb-2">Water — last 14 days</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={waterChartData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={40} />
              <Tooltip />
              <ReferenceLine y={waterGoal} stroke="#3b82f6" strokeDasharray="4 4" />
              <Bar dataKey="ml" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <p className="label mb-2">Sleep — last 14 days</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={sleepChartData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={30} />
              <Tooltip />
              <ReferenceLine y={sleepGoal} stroke="#8b5cf6" strokeDasharray="4 4" />
              <Bar dataKey="hours" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card sm:col-span-2">
          <p className="label mb-2">Weight — last 30 days</p>
          {weightLogs.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={weightChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={40} domain={["auto", "auto"]} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {people.map((p, i) => (
                  <Line
                    key={p.id}
                    type="monotone"
                    dataKey={p.name}
                    stroke={PERSON_COLORS[i % PERSON_COLORS.length]}
                    strokeWidth={2}
                    connectNulls
                    dot
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">Log a weight entry to see the trend here.</p>
          )}
        </div>

        <div className="card sm:col-span-2">
          <p className="label mb-2">
            Push-up trend{people.find((p) => p.id === selectedPersonId) ? ` — ${people.find((p) => p.id === selectedPersonId)!.name}` : ""}
            {" — "}last {pushupTrend.length || 0} workouts
          </p>
          {pushupTrend.length > 1 ? (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={pushupTrend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={30} />
                <Tooltip />
                <Line type="monotone" dataKey="reps" stroke="#f97316" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">
              Log a couple of workouts to see your push-up trend here.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
