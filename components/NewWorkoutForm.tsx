"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Person } from "@prisma/client";
import type { DayPlan, WorkoutType } from "@/lib/program";
import { dayKey } from "@/lib/dates";

interface Props {
  defaultType: WorkoutType;
  defaultRounds: number;
  /** Rounds to fall back to when switching from Minimum Day to A/B (independent of what's currently selected). */
  phaseRoundsDefault: number;
  phaseLabel: string;
  programDay: number;
  weeklyPlan: DayPlan;
  people: Person[];
  defaultPersonId?: string;
}

const TYPE_LABELS: Record<WorkoutType, string> = {
  A: "A — Strength",
  B: "B — Athletic",
  MIN: "Minimum Day",
  KB: "Kettlebell",
};

const PLAN_COPY: Record<DayPlan["type"], string> = {
  A: "Workout A",
  B: "Workout B",
  REST: "a rest day",
  MOBILITY: "a mobility day",
};

export function NewWorkoutForm({
  defaultType,
  defaultRounds,
  phaseRoundsDefault,
  phaseLabel,
  programDay,
  weeklyPlan,
  people,
  defaultPersonId,
}: Props) {
  const router = useRouter();
  const [type, setType] = useState<WorkoutType>(defaultType);
  const [date, setDate] = useState(dayKey(new Date()));
  const [rounds, setRounds] = useState(defaultRounds);
  const [participantIds, setParticipantIds] = useState<string[]>(
    defaultPersonId ? [defaultPersonId] : people[0] ? [people[0].id] : []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleParticipant(id: string) {
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  function selectType(t: WorkoutType) {
    setType(t);
    // Reset to a sensible default when switching — but leave it alone if
    // they're just re-clicking the type they're already on.
    if (t !== type) setRounds(t === "MIN" ? 1 : t === "KB" ? 5 : phaseRoundsDefault);
  }

  function reset() {
    setType(defaultType);
    setDate(dayKey(new Date()));
    setRounds(defaultRounds);
    setParticipantIds(defaultPersonId ? [defaultPersonId] : people[0] ? [people[0].id] : []);
    setError(null);
  }

  async function start() {
    if (participantIds.length === 0) {
      setError("Pick at least one person.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workoutType: type,
          phaseLabel: type === "MIN" ? "Minimum Day" : type === "KB" ? "Kettlebell" : phaseLabel,
          programDay,
          rounds,
          date,
          participantIds,
        }),
      });
      if (!res.ok) throw new Error("Failed to start workout");
      const created = await res.json();
      router.push(`/workout/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Log a workout</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your weekly rotation says {weeklyPlan.weekday} is {PLAN_COPY[weeklyPlan.type]}.
        </p>
      </div>

      <div className="card flex flex-col gap-4">
        <div>
          <label className="label">Workout</label>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(TYPE_LABELS) as WorkoutType[]).map((t) => (
              <button
                key={t}
                className={type === t ? "btn-primary" : "btn-secondary"}
                onClick={() => selectType(t)}
              >
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {type === "MIN"
              ? "Normally 1 round (~10 min) — bump up Rounds below if you want more."
              : type === "KB"
              ? "9 kettlebell exercises, 5 reps each — enter the weight you used per set."
              : `${phaseLabel} · target reps prefilled per round`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Date</label>
            <input
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Rounds</label>
            <input
              type="number"
              min={1}
              max={5}
              className="input"
              value={rounds}
              onChange={(e) => setRounds(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>

        {people.length > 1 && (
          <div>
            <label className="label">Who's doing this?</label>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <button
                  key={p.id}
                  className={participantIds.includes(p.id) ? "btn-primary" : "btn-secondary"}
                  onClick={() => toggleParticipant(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
            {participantIds.length > 1 && (
              <p className="mt-1 text-xs text-slate-500">
                Doing this together: logging becomes a tick-mark per person per exercise, using the
                same target reps — no need to type reps for everyone separately.
              </p>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="flex gap-2">
        <button className="btn-primary" onClick={start} disabled={saving}>
          {saving ? "Starting…" : "Start workout"}
        </button>
        <button className="btn-secondary" onClick={reset} disabled={saving}>
          Reset
        </button>
      </div>
    </div>
  );
}
