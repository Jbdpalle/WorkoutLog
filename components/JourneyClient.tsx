"use client";

import { useMemo, useState } from "react";
import type { Person, WeightLog, WaistLog, FoodLog, WaterLog, WorkoutLog, Exercise, WorkoutParticipant } from "@prisma/client";
import { dayKey, shortLabel } from "@/lib/dates";
import { kgToDisplay, type WeightUnit } from "@/lib/weight";
import { cmToDisplay, type WaistUnit } from "@/lib/waist";
import { calcBmi, bmiCategory } from "@/lib/bmi";
import { MEAL_SLOT_LABELS, type MealSlot } from "@/lib/food";

type WorkoutWithDetail = WorkoutLog & {
  exercises: Exercise[];
  participants: (WorkoutParticipant & { person: Person })[];
};

interface Props {
  people: Person[];
  weightUnit: WeightUnit;
  waistUnit: WaistUnit;
  weightLogs: WeightLog[];
  waistLogs: WaistLog[];
  foodLogs: FoodLog[];
  waterLogs: WaterLog[];
  workouts: WorkoutWithDetail[];
}

type DayRow = {
  key: string;
  weight: WeightLog | null;
  waist: WaistLog | null;
  photoTaken: boolean;
  food: FoodLog[];
  waterMl: number;
  workouts: WorkoutWithDetail[];
};

export function JourneyClient({
  people,
  weightUnit,
  waistUnit,
  weightLogs,
  waistLogs,
  foodLogs,
  waterLogs,
  workouts,
}: Props) {
  const defaultPerson = people.find((p) => p.isDefault) ?? people[0];
  const [personId, setPersonId] = useState(defaultPerson?.id ?? "");
  const [expanded, setExpanded] = useState<Record<string, "food" | "training" | null>>({});

  const person = people.find((p) => p.id === personId);

  const waterByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of waterLogs) {
      const k = dayKey(w.date);
      map.set(k, (map.get(k) ?? 0) + w.amountMl);
    }
    return map;
  }, [waterLogs]);

  const rows = useMemo(() => {
    const byDay = new Map<string, DayRow>();

    function getRow(k: string): DayRow {
      let row = byDay.get(k);
      if (!row) {
        row = { key: k, weight: null, waist: null, photoTaken: false, food: [], waterMl: waterByDay.get(k) ?? 0, workouts: [] };
        byDay.set(k, row);
      }
      return row;
    }

    for (const w of weightLogs) {
      if (w.personId !== personId) continue;
      getRow(dayKey(w.date)).weight = w;
    }
    for (const w of waistLogs) {
      if (w.personId !== personId) continue;
      const row = getRow(dayKey(w.date));
      row.waist = w;
      if (w.photoTaken) row.photoTaken = true;
    }
    for (const f of foodLogs) {
      if (f.personId !== personId) continue;
      getRow(dayKey(f.date)).food.push(f);
    }
    for (const w of workouts) {
      if (!w.participants.some((p) => p.personId === personId)) continue;
      getRow(dayKey(w.date)).workouts.push(w);
    }

    return [...byDay.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  }, [personId, weightLogs, waistLogs, foodLogs, workouts, waterByDay]);

  function toggle(k: string, section: "food" | "training") {
    setExpanded((prev) => ({ ...prev, [k]: prev[k] === section ? null : section }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Journey</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          A day-by-day view of weight, waist, food, water, and training — only days with something logged are shown.
        </p>
      </div>

      {people.length > 1 && (
        <select className="input w-auto" value={personId} onChange={(e) => setPersonId(e.target.value)}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}

      {rows.length === 0 && (
        <p className="card text-sm text-slate-500">Nothing logged yet for {person?.name ?? "this person"} in the last 90 days.</p>
      )}

      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const bmi = row.weight && person?.heightCm ? calcBmi(row.weight.weightKg, person.heightCm) : null;
          const totalCalories = row.food.reduce((sum, f) => sum + (f.calories ?? 0), 0);
          return (
            <div key={row.key} className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{shortLabel(row.key)}</p>
                {row.photoTaken && <span title="Photo taken">📷</span>}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div>
                  <p className="label">Weight</p>
                  <p>{row.weight ? `${kgToDisplay(row.weight.weightKg, weightUnit).toFixed(1)} ${weightUnit}` : "—"}</p>
                  {bmi && <p className="text-xs text-slate-500">BMI {bmi.toFixed(1)} ({bmiCategory(bmi)})</p>}
                </div>
                <div>
                  <p className="label">Waist</p>
                  <p>{row.waist ? `${cmToDisplay(row.waist.waistCm, waistUnit).toFixed(1)} ${waistUnit}` : "—"}</p>
                </div>
                <div>
                  <p className="label">Water</p>
                  <p>{row.waterMl > 0 ? `${row.waterMl} ml` : "—"}</p>
                </div>
                <div>
                  <p className="label">Calories</p>
                  <p>{totalCalories > 0 ? `~${totalCalories} kcal` : "—"}</p>
                </div>
              </div>

              <div className="mt-2 flex gap-2 text-xs">
                <button
                  className="btn-secondary px-2 py-1"
                  disabled={row.food.length === 0}
                  onClick={() => toggle(row.key, "food")}
                >
                  🍽️ Food ({row.food.length}){row.food.length > 0 ? (expanded[row.key] === "food" ? " ▲" : " ▼") : ""}
                </button>
                <button
                  className="btn-secondary px-2 py-1"
                  disabled={row.workouts.length === 0}
                  onClick={() => toggle(row.key, "training")}
                >
                  🏋️ Training ({row.workouts.length}){row.workouts.length > 0 ? (expanded[row.key] === "training" ? " ▲" : " ▼") : ""}
                </button>
              </div>

              {expanded[row.key] === "food" && row.food.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1 border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800">
                  {row.food.map((f) => (
                    <li key={f.id} className="flex justify-between gap-2">
                      <span>
                        {MEAL_SLOT_LABELS[f.mealSlot as MealSlot] ?? f.mealSlot} — {f.name}
                      </span>
                      <span>{f.calories != null ? `~${f.calories} kcal` : "—"}</span>
                    </li>
                  ))}
                </ul>
              )}

              {expanded[row.key] === "training" && row.workouts.length > 0 && (
                <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800">
                  {row.workouts.map((w) => {
                    const myExercises = w.exercises.filter((e) => e.personId === personId);
                    return (
                      <div key={w.id}>
                        <p className="font-medium text-slate-600 dark:text-slate-300">
                          {w.workoutType} — {w.rounds} round{w.rounds !== 1 ? "s" : ""}
                        </p>
                        <ul className="pl-3">
                          {myExercises.map((e) => (
                            <li key={e.id}>
                              {e.name} (round {e.round}): {e.actualReps ?? e.targetReps ?? "—"}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
