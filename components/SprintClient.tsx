"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Person, HabitLog, WaistLog, WeightLog, WorkoutLog, Exercise, WorkoutParticipant } from "@prisma/client";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dayKey, startOfDay } from "@/lib/dates";
import { cmToDisplay, displayToCm, type WaistUnit } from "@/lib/waist";
import { kgToDisplay, displayToKg, type WeightUnit } from "@/lib/weight";

type Tab = "weeks" | "checkin" | "playbook";

type WorkoutWithDetail = WorkoutLog & { exercises: Exercise[]; participants: WorkoutParticipant[] };

interface Props {
  people: Person[];
  weightUnit: WeightUnit;
  waistUnit: WaistUnit;
  habitLogs: HabitLog[];
  waistLogs: WaistLog[];
  weightLogs: WeightLog[];
  workouts: WorkoutWithDetail[];
}

const HABIT_FIELDS: { key: keyof HabitLog; label: string }[] = [
  { key: "trained", label: "Trained / walked" },
  { key: "protein", label: "Protein every meal" },
  { key: "dinnerBy7", label: "Dinner by 7" },
  { key: "noTakeout", label: "No unplanned takeout" },
  { key: "sleptWell", label: "7+ hrs sleep" },
];

function score(log: HabitLog | undefined): number {
  if (!log) return 0;
  return HABIT_FIELDS.reduce((n, f) => n + (log[f.key] ? 1 : 0), 0);
}

const SPRINT_LENGTH_DAYS = 56;

export function SprintClient({ people, weightUnit, waistUnit, habitLogs, waistLogs, weightLogs, workouts }: Props) {
  const router = useRouter();
  const defaultPerson = people.find((p) => p.isDefault) ?? people[0];
  const [personId, setPersonId] = useState(defaultPerson?.id ?? "");
  const [tab, setTab] = useState<Tab>("weeks");
  const [busy, setBusy] = useState(false);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const [waistInput, setWaistInput] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const [photoTaken, setPhotoTaken] = useState(false);
  const [waistUnitState, setWaistUnitState] = useState<WaistUnit>(waistUnit);
  const [weightUnitState, setWeightUnitState] = useState<WeightUnit>(weightUnit);

  const person = people.find((p) => p.id === personId);

  const scoresByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of habitLogs) {
      if (log.personId !== personId) continue;
      map.set(dayKey(log.date), score(log));
    }
    return map;
  }, [habitLogs, personId]);

  const habitByDay = useMemo(() => {
    const map = new Map<string, HabitLog>();
    for (const log of habitLogs) {
      if (log.personId !== personId) continue;
      map.set(dayKey(log.date), log);
    }
    return map;
  }, [habitLogs, personId]);

  const workoutsByDay = useMemo(() => {
    const map = new Map<string, WorkoutWithDetail[]>();
    for (const w of workouts) {
      if (!w.participants.some((p) => p.personId === personId)) continue;
      const k = dayKey(w.date);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(w);
    }
    return map;
  }, [workouts, personId]);

  const streak = useMemo(() => {
    const today = startOfDay(new Date());
    const todayKey = dayKey(today);
    const todayHasWon = (scoresByDay.get(todayKey) ?? 0) >= 4;
    const cursor = new Date(today);
    if (!todayHasWon) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const k = dayKey(cursor);
      if ((scoresByDay.get(k) ?? 0) >= 4) {
        count++;
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    }
    return count;
  }, [scoresByDay]);

  const sprintDays = useMemo(() => {
    if (!person?.sprintStartDate) return [];
    const start = startOfDay(person.sprintStartDate);
    const today = startOfDay(new Date());
    const days = [];
    for (let i = 0; i < SPRINT_LENGTH_DAYS; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const k = dayKey(d);
      const isFuture = d.getTime() > today.getTime();
      const isToday = d.getTime() === today.getTime();
      days.push({ dayNumber: i + 1, dateKey: k, date: d, isFuture, isToday, score: isFuture ? null : scoresByDay.get(k) ?? 0 });
    }
    return days;
  }, [person?.sprintStartDate, scoresByDay]);

  const waistForPerson = waistLogs.filter((w) => w.personId === personId);
  const weightForPerson = weightLogs.filter((w) => w.personId === personId);

  const waistChartData = useMemo(() => {
    return [...waistForPerson]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((w) => ({
        day: new Date(w.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        waist: Number(cmToDisplay(w.waistCm, waistUnitState).toFixed(1)),
      }));
  }, [waistForPerson, waistUnitState]);

  async function startSprintToday() {
    if (!personId) return;
    setBusy(true);
    try {
      await fetch(`/api/people/${personId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sprintStartDate: new Date().toISOString() }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function clearSprint() {
    if (!personId) return;
    if (!confirm("Clear the sprint start date? Your logged waist/weight/habit data stays — this just resets the 8-week grid.")) return;
    setBusy(true);
    try {
      await fetch(`/api/people/${personId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sprintStartDate: null }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function submitCheckIn() {
    const waistVal = Number(waistInput);
    if (!Number.isFinite(waistVal) || waistVal <= 0 || !personId) return;
    setBusy(true);
    try {
      await fetch("/api/waist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId,
          waistCm: displayToCm(waistVal, waistUnitState),
          photoTaken,
        }),
      });
      if (weightInput) {
        const weightVal = Number(weightInput);
        if (Number.isFinite(weightVal) && weightVal > 0) {
          await fetch("/api/weight", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ personId, weightKg: displayToKg(weightVal, weightUnitState) }),
          });
        }
      }
      setWaistInput("");
      setWeightInput("");
      setPhotoTaken(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteWaist(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/waist?id=${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Sprint</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          An 8-week habit-change challenge — daily scorecard, weekly check-in, and the playbook to
          fall back on.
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

      <div className="flex gap-2">
        {([
          ["weeks", "8 Weeks"],
          ["checkin", "Check-in"],
          ["playbook", "Playbook"],
        ] as [Tab, string][]).map(([t, label]) => (
          <button key={t} className={tab === t ? "btn-primary" : "btn-secondary"} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "weeks" && (
        <div className="flex flex-col gap-4">
          {!person?.sprintStartDate ? (
            <div className="card">
              <p className="text-sm">No sprint running for {person?.name ?? "this person"} yet.</p>
              <button className="btn-primary mt-3" disabled={busy} onClick={startSprintToday}>
                Start 8-week sprint today
              </button>
            </div>
          ) : (
            <>
              <div className="card flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="label">Streak</p>
                  <p className="text-2xl font-bold">{streak} day{streak === 1 ? "" : "s"} 🔥</p>
                  <p className="text-xs text-slate-500">
                    Started {new Date(person.sprintStartDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    {" · "}4/5 habits a day keeps the streak alive
                  </p>
                </div>
                <button className="btn-secondary text-xs" disabled={busy} onClick={clearSprint}>
                  Reset sprint
                </button>
              </div>

              <div className="card">
                <div className="grid grid-cols-7 gap-1.5">
                  {sprintDays.map((d) => (
                    <button
                      key={d.dateKey}
                      type="button"
                      disabled={d.isFuture}
                      title={`Day ${d.dayNumber} — ${d.date.toLocaleDateString()}${d.score !== null ? ` — ${d.score}/5` : ""}`}
                      onClick={() => setSelectedDayKey((prev) => (prev === d.dateKey ? null : d.dateKey))}
                      className={[
                        "flex aspect-square items-center justify-center rounded text-[10px] font-medium",
                        d.isFuture ? "cursor-default" : "cursor-pointer",
                        d.isToday ? "ring-2 ring-slate-900 dark:ring-slate-100" : "",
                        selectedDayKey === d.dateKey ? "ring-2 ring-blue-500" : "",
                        d.isFuture
                          ? "bg-slate-50 text-slate-300 dark:bg-slate-900 dark:text-slate-700"
                          : d.score! >= 4
                            ? "bg-emerald-500 text-white"
                            : d.score! >= 1
                              ? "bg-amber-400 text-white"
                              : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
                      ].join(" ")}
                    >
                      {d.dayNumber}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-500" /> 4-5/5</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-400" /> 1-3/5</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-800" /> missed</span>
                  <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-50 dark:bg-slate-900" /> upcoming</span>
                </div>
                <p className="mt-2 text-xs text-slate-400">Tap a day to see its habits and workout.</p>
              </div>

              {selectedDayKey && (() => {
                const day = sprintDays.find((d) => d.dateKey === selectedDayKey);
                const habit = habitByDay.get(selectedDayKey);
                const dayWorkouts = workoutsByDay.get(selectedDayKey) ?? [];
                return (
                  <div className="card">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">
                        Day {day?.dayNumber} — {day?.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </p>
                      <button className="text-xs text-slate-400" onClick={() => setSelectedDayKey(null)}>
                        ✕ close
                      </button>
                    </div>

                    <div className="mt-2">
                      <p className="label">Habits ({score(habit) }/5)</p>
                      {habit ? (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {HABIT_FIELDS.map((f) => (
                            <span
                              key={f.key}
                              className={
                                habit[f.key]
                                  ? "rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400"
                                  : "rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800"
                              }
                            >
                              {habit[f.key] ? "✓" : "✗"} {f.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400">Nothing logged this day.</p>
                      )}
                    </div>

                    <div className="mt-3">
                      <p className="label">Workout</p>
                      {dayWorkouts.length === 0 ? (
                        <p className="text-sm text-slate-400">No workout logged this day.</p>
                      ) : (
                        dayWorkouts.map((w) => {
                          const myExercises = w.exercises.filter((e) => e.personId === personId);
                          return (
                            <div key={w.id} className="mt-1">
                              <p className="text-sm font-medium">
                                {w.workoutType} — {w.rounds} round{w.rounds !== 1 ? "s" : ""}
                                {w.phaseLabel ? ` · ${w.phaseLabel}` : ""}
                              </p>
                              {myExercises.length > 0 && (
                                <ul className="mt-1 pl-3 text-xs text-slate-500">
                                  {myExercises.map((e) => (
                                    <li key={e.id}>
                                      {e.name} (round {e.round}): {e.actualReps ?? e.targetReps ?? "—"}
                                      {e.actualWeight ? ` @ ${e.actualWeight}` : ""}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {tab === "checkin" && (
        <div className="flex flex-col gap-4">
          <div className="card flex flex-col gap-3">
            <p className="label">Weekly check-in</p>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label">Waist</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.1"
                    className="input w-24"
                    placeholder={waistUnitState}
                    value={waistInput}
                    onChange={(e) => setWaistInput(e.target.value)}
                  />
                  {(["cm", "in"] as WaistUnit[]).map((u) => (
                    <button
                      key={u}
                      className={waistUnitState === u ? "btn-primary px-2" : "btn-secondary px-2"}
                      onClick={() => setWaistUnitState(u)}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Weight (optional)</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.1"
                    className="input w-24"
                    placeholder={weightUnitState}
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                  />
                  {(["kg", "lbs"] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      className={weightUnitState === u ? "btn-primary px-2" : "btn-secondary px-2"}
                      onClick={() => setWeightUnitState(u)}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={photoTaken} onChange={(e) => setPhotoTaken(e.target.checked)} />
                Took my side-view photo
              </label>
            </div>
            <button className="btn-primary self-start" disabled={busy || !waistInput} onClick={submitCheckIn}>
              Save check-in
            </button>
          </div>

          <div className="card">
            <p className="label mb-2">Waist trend</p>
            {waistChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={waistChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={40} domain={["auto", "auto"]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="waist" stroke="#ec4899" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">Log a check-in to see the trend here.</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {waistForPerson.map((w) => (
              <div key={w.id} className="card flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">
                    {cmToDisplay(w.waistCm, waistUnitState).toFixed(1)} {waistUnitState}
                    {w.photoTaken ? " · 📷" : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(w.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                </div>
                <button className="btn-secondary text-red-500" disabled={busy} onClick={() => deleteWaist(w.id)}>
                  Delete
                </button>
              </div>
            ))}
            {weightForPerson.length > 0 && (
              <p className="text-xs text-slate-500">
                Weight entries from check-ins show up on the Dashboard's Weight chart and History's Weight tab too.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "playbook" && <Playbook />}
    </div>
  );
}

function Playbook() {
  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <p className="label mb-2">The plate rule</p>
        <p className="text-sm">
          Picture your plate as a cricket field: <strong>half vegetables</strong> (the outfield),
          a <strong>quarter protein</strong> (your star batsman — never skipped), a{" "}
          <strong>quarter carbs</strong> (rice or roti — useful, but they don't get to bat all day).
        </p>
      </div>

      <div className="card overflow-x-auto">
        <p className="label mb-2">Hand portions (no scale needed)</p>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-slate-100 dark:border-slate-800">
              <td className="py-1.5 pr-3 font-medium">Protein</td>
              <td className="py-1.5 text-slate-500">~1.5 palms</td>
            </tr>
            <tr className="border-b border-slate-100 dark:border-slate-800">
              <td className="py-1.5 pr-3 font-medium">Carbs</td>
              <td className="py-1.5 text-slate-500">1 cupped fist (~1 cup rice or 2 roti)</td>
            </tr>
            <tr className="border-b border-slate-100 dark:border-slate-800">
              <td className="py-1.5 pr-3 font-medium">Fats</td>
              <td className="py-1.5 text-slate-500">1 thumb</td>
            </tr>
            <tr>
              <td className="py-1.5 pr-3 font-medium">Vegetables</td>
              <td className="py-1.5 text-slate-500">2 fists or more</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <p className="label mb-2">A day on the plan</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="pb-1.5 pr-2">When</th>
              <th className="pb-1.5 pr-2">Meal</th>
              <th className="pb-1.5">Protein</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Wake-up", "Grab-and-go breakfast (3-egg omelette or boiled eggs + banana, or overnight oats)", "~15-20g"],
              ["~11:00", "Pocket snack — roasted chana, peanuts, or fruit", "~5-8g"],
              ["12:30-1:30", "Main meal — 2 roti + dal + egg curry + curd, or rice + chicken curry + salad", "~30-40g"],
              ["~4:00", "Snack — sprouts chaat, whey + fruit, or buttermilk + peanuts", "~10-25g"],
              ["By 7:00", "Light dinner — omelette, chicken + veg stir-fry, or paneer tikka + salad", "~25-35g"],
              ["~10:00", "Protein dessert (see below)", "~15-25g"],
            ].map(([when, meal, protein]) => (
              <tr key={when} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="py-1.5 pr-2 align-top font-medium">{when}</td>
                <td className="py-1.5 pr-2 align-top text-slate-600 dark:text-slate-300">{meal}</td>
                <td className="py-1.5 align-top text-slate-500">{protein}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">
          Roughly 110-130g protein/day total — all figures approximate, check labels on packaged items.
        </p>
      </div>

      <div className="card">
        <p className="label mb-2">~10pm options, ranked</p>
        <ul className="flex flex-col gap-1.5 text-sm">
          <li>✅ <strong>Whey with water</strong> — best, most protein for fewest calories</li>
          <li>👍 <strong>Glass of milk</strong> — ~8g protein, filling and calming</li>
          <li>👌 <strong>Fruit</strong> — fine, but almost no protein</li>
          <li>⚠️ <strong>Protein bar</strong> — check the label; want 15g+ protein, under ~8g sugar</li>
        </ul>
      </div>

      <div className="card">
        <p className="label mb-2">3 safe takeout orders (decide now, not at 9pm)</p>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
          <li>Tandoori chicken + salad + 1 roti</li>
          <li>Grilled fish or paneer tikka + dal</li>
          <li>Chicken or egg bhurji + 2 roti, no fried sides</li>
        </ol>
        <p className="mt-2 text-xs text-slate-500">
          Avoid: biryani, anything fried, creamy gravies (butter chicken, malai), sugary drinks.
        </p>
      </div>

      <div className="card">
        <p className="label mb-2">Sunday prep (30 min saves the week)</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>Boil or pre-chop for 12 eggs' worth of breakfasts</li>
          <li>Cook ~1kg chicken, split into 4 boxes</li>
          <li>Hang 1L curd overnight for protein desserts</li>
          <li>Soak chana or sprouts for the 4pm snack</li>
          <li>Chop onions and capsicum for omelettes</li>
        </ul>
      </div>

      <div className="card overflow-x-auto">
        <p className="label mb-2">6 rules for discipline as a system, not willpower</p>
        <table className="w-full text-sm">
          <tbody>
            {[
              ["Decide once, repeat", "Same breakfast and lunch on weekdays — no daily debate"],
              ["Never miss twice", "One bad meal is normal; two in a row starts a new habit"],
              ["Minimum day", "Terrible day? 10 min training + hit protein + dinner by 7. Still counts."],
              ["Change your environment", "No chips/sweets at home; fruit, chana, whey visible"],
              ["If-then plans", "\"If hungry after 10, I drink water or milk\" — decide before the moment comes"],
              ["Sunday review", "10 min: measure waist, side photo, fix one thing that slipped"],
            ].map(([rule, meaning]) => (
              <tr key={rule} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="py-1.5 pr-3 align-top font-medium">{rule}</td>
                <td className="py-1.5 align-top text-slate-600 dark:text-slate-300">{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <p className="label mb-2">Daily scorecard — aim for 4 out of 5</p>
        <ul className="flex list-none flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          <li>☐ Trained or walked</li>
          <li>☐ Protein at every meal</li>
          <li>☐ Dinner done by 7</li>
          <li>☐ No takeout outside the safe list</li>
          <li>☐ 7+ hours of sleep</li>
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          4/5 on most days over 8 weeks is what gets results. Perfection isn't required — that's
          what the Dashboard's habit card and this page's streak track.
        </p>
      </div>

      <div className="card overflow-x-auto">
        <p className="label mb-2">What if…</p>
        <table className="w-full text-sm">
          <tbody>
            {[
              ["You overslept and skipped breakfast", "Eat 2 eggs + a banana in the car — not nothing. Skipping breakfast leads to overeating later."],
              ["Running late", "Push the main meal later, but still eat before you need to be sharp again."],
              ["No Sunday prep left", "Order one of your 3 safe orders. Still a win."],
              ["Craving sweets at 11pm", "Warm chocolate whey milk covers the craving and adds protein."],
              ["A bad weekend happens", "Don't wait for Monday — restart at the very next meal."],
            ].map(([q, a]) => (
              <tr key={q} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="py-1.5 pr-3 align-top font-medium">{q}</td>
                <td className="py-1.5 align-top text-slate-600 dark:text-slate-300">{a}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <p className="label mb-2">Kitchen closes at 7</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>Set a phone alarm called "Kitchen closed"</li>
          <li>Eat away from your laptop for 15 minutes — eating while working turns 20 minutes into 2 hours</li>
          <li>Brush your teeth right after dinner — a strong signal that eating is done</li>
        </ul>
      </div>

      <div className="card">
        <p className="label mb-2">One health check</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          If the belly feels hard rather than soft, or a ridge bulges down the middle when you sit
          up, that isn't simply fat — get a doctor to look at it.
        </p>
      </div>
    </div>
  );
}
