"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Exercise, Person, SleepLog, WaterLog, WeightLog, WorkoutLog, WorkoutParticipant } from "@prisma/client";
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
import { kgToDisplay, type WeightUnit } from "@/lib/weight";
import { PERSON_COLORS } from "@/lib/colors";

type WorkoutWithExtras = WorkoutLog & {
  exercises: Exercise[];
  participants: (WorkoutParticipant & { person: Person })[];
};
type WeightWithPerson = WeightLog & { person: Person };
type Tab = "workouts" | "water" | "sleep" | "weight";

interface Props {
  workouts: WorkoutWithExtras[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightWithPerson[];
  people: Person[];
  weightUnit: WeightUnit;
  waterGoalMl: number;
  sleepGoalHrs: number;
}

function fmtDate(d: Date | string) {
  return new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function HistoryClient({
  workouts,
  waterLogs,
  sleepLogs,
  weightLogs,
  people,
  weightUnit,
  waterGoalMl,
  sleepGoalHrs,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("workouts");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [personFilter, setPersonFilter] = useState<string>("all");

  const defaultPerson = people.find((p) => p.isDefault) ?? people[0];
  const trendPersonId = personFilter === "all" ? defaultPerson?.id ?? "" : personFilter;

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

  const weightChartData = useMemo(() => {
    const days = lastNDayKeys(30);
    const byDay = new Map<string, Record<string, number>>();
    for (const log of weightLogs) {
      const k = dayKey(log.date);
      if (!byDay.has(k)) byDay.set(k, {});
      byDay.get(k)![log.person.name] = Number(kgToDisplay(log.weightKg, weightUnit).toFixed(1));
    }
    return days.map((k) => ({ day: shortLabel(k), ...(byDay.get(k) ?? {}) }));
  }, [weightLogs, weightUnit]);

  const pushupTrend = useMemo(() => {
    return [...workouts]
      .reverse()
      .map((w) => {
        const pushups = w.exercises.find(
          (e) => e.name === "Push-ups" && e.round === 1 && e.personId === trendPersonId
        );
        const reps = firstNumber(pushups?.actualReps) ?? firstNumber(pushups?.targetReps);
        return { day: shortLabel(dayKey(w.date)), reps: reps ?? 0 };
      })
      .filter((d) => d.reps > 0);
  }, [workouts, trendPersonId]);

  async function deleteWater(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/water?id=${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteSleep(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/sleep?id=${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteWeight(id: string) {
    setBusyId(id);
    try {
      await fetch(`/api/weight?id=${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const visibleWorkouts =
    personFilter === "all"
      ? workouts
      : workouts.filter((w) => w.participants.some((p) => p.personId === personFilter));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">History</h1>

      <div className="flex gap-2">
        {(["workouts", "water", "sleep", "weight"] as Tab[]).map((t) => (
          <button
            key={t}
            className={tab === t ? "btn-primary capitalize" : "btn-secondary capitalize"}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "workouts" && (
        <div className="flex flex-col gap-2">
          {people.length > 1 && (
            <select className="input w-auto self-start" value={personFilter} onChange={(e) => setPersonFilter(e.target.value)}>
              <option value="all">Everyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <div className="card">
            <p className="label mb-2">
              Push-up trend
              {trendPersonId && people.find((p) => p.id === trendPersonId)
                ? ` — ${people.find((p) => p.id === trendPersonId)!.name}`
                : ""}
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

          {visibleWorkouts.length === 0 && <p className="text-sm text-slate-400">No workouts logged yet.</p>}
          {visibleWorkouts.map((w) => {
            const roundsLogged = new Set(w.exercises.map((e) => e.round)).size;
            const names = w.participants.map((p) => p.person.name).join(", ");
            return (
              <Link
                key={w.id}
                href={`/workout/${w.id}`}
                className="card flex items-center justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div>
                  <p className="text-sm font-medium">
                    Workout {w.workoutType} {w.phaseLabel ? `— ${w.phaseLabel}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fmtDate(w.date)} · {roundsLogged}/{w.rounds} round{w.rounds === 1 ? "" : "s"} logged
                    {w.programDay ? ` · Day ${w.programDay}` : ""}
                    {names ? ` · ${names}` : ""}
                  </p>
                </div>
                <span className="text-slate-400">→</span>
              </Link>
            );
          })}
        </div>
      )}

      {tab === "water" && (
        <div className="flex flex-col gap-2">
          <div className="card">
            <p className="label mb-2">Water — last 14 days</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={waterChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <ReferenceLine y={waterGoalMl} stroke="#3b82f6" strokeDasharray="4 4" />
                <Bar dataKey="ml" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {waterLogs.length === 0 && <p className="text-sm text-slate-400">No water logged yet.</p>}
          {waterLogs.map((w) => (
            <div key={w.id} className="card flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{w.amountMl} ml</p>
                <p className="text-xs text-slate-500">{fmtDate(w.date)}</p>
              </div>
              <button
                className="btn-secondary text-red-500"
                disabled={busyId === w.id}
                onClick={() => deleteWater(w.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "sleep" && (
        <div className="flex flex-col gap-2">
          <div className="card">
            <p className="label mb-2">Sleep — last 14 days</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={sleepChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={30} />
                <Tooltip />
                <ReferenceLine y={sleepGoalHrs} stroke="#8b5cf6" strokeDasharray="4 4" />
                <Bar dataKey="hours" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {sleepLogs.length === 0 && <p className="text-sm text-slate-400">No sleep logged yet.</p>}
          {sleepLogs.map((s) => (
            <div key={s.id} className="card flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{s.hours} hrs</p>
                <p className="text-xs text-slate-500">{fmtDate(s.date)}</p>
              </div>
              <button
                className="btn-secondary text-red-500"
                disabled={busyId === s.id}
                onClick={() => deleteSleep(s.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "weight" && (
        <div className="flex flex-col gap-2">
          <div className="card">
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
          {weightLogs.length === 0 && <p className="text-sm text-slate-400">No weight logged yet.</p>}
          {weightLogs.map((w) => (
            <div key={w.id} className="card flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">
                  {kgToDisplay(w.weightKg, weightUnit).toFixed(1)} {weightUnit} — {w.person.name}
                </p>
                <p className="text-xs text-slate-500">{fmtDate(w.date)}</p>
              </div>
              <button
                className="btn-secondary text-red-500"
                disabled={busyId === w.id}
                onClick={() => deleteWeight(w.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
