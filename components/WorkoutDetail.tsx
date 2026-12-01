"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Exercise, Person, WorkoutLog, WorkoutParticipant } from "@prisma/client";
import type { ExerciseTemplate } from "@/lib/program";
import { dayKey } from "@/lib/dates";

type WorkoutWithExtras = WorkoutLog & {
  exercises: Exercise[];
  participants: (WorkoutParticipant & { person: Person })[];
};

interface Props {
  workout: WorkoutWithExtras;
  template: ExerciseTemplate[];
}

interface RoundEntry {
  actualReps: string;
  actualWeight: string;
  completed: boolean;
}

// roundData[round][personId][exerciseName]
type RoundData = Record<number, Record<string, Record<string, RoundEntry>>>;

function buildRoundState(workout: WorkoutWithExtras, template: ExerciseTemplate[], participants: Person[]) {
  const data: RoundData = {};
  const saved: Record<number, boolean> = {};
  const exerciseLists: Record<number, ExerciseTemplate[]> = {};
  for (let r = 1; r <= Math.max(workout.rounds, 1); r++) {
    const existingForRound = workout.exercises.filter((e) => e.round === r);
    saved[r] = existingForRound.length > 0;

    // Once a round's been saved, its own exercise list (in the order it was
    // saved, which may include ones added beyond the template) is the
    // source of truth — not the template, which only seeds a fresh round.
    let names: ExerciseTemplate[];
    if (existingForRound.length > 0) {
      const byName = new Map<string, string>();
      for (const e of [...existingForRound].sort((a, b) => a.order - b.order)) {
        if (!byName.has(e.name)) byName.set(e.name, e.targetReps ?? "");
      }
      names = [...byName.entries()].map(([name, targetReps]) => ({ name, targetReps }));
    } else {
      names = template;
    }
    exerciseLists[r] = names;

    data[r] = {};
    for (const p of participants) {
      data[r][p.id] = {};
      for (const t of names) {
        const ex = existingForRound.find((e) => e.personId === p.id && e.name === t.name);
        data[r][p.id][t.name] = {
          actualReps: ex?.actualReps ?? "",
          actualWeight: ex?.actualWeight ?? "",
          completed: ex?.completed ?? false,
        };
      }
    }
  }
  return { data, saved, exerciseLists };
}

export function WorkoutDetail({ workout, template }: Props) {
  const router = useRouter();
  const participants = workout.participants.map((wp) => wp.person);
  const isGroup = participants.length > 1;

  const initial = buildRoundState(workout, template, participants);
  const [roundData, setRoundData] = useState<RoundData>(initial.data);
  const [roundSaved, setRoundSaved] = useState(initial.saved);
  const [exerciseLists, setExerciseLists] = useState<Record<number, ExerciseTemplate[]>>(initial.exerciseLists);
  const [newExerciseName, setNewExerciseName] = useState<Record<number, string>>({});
  const [savingRound, setSavingRound] = useState<number | null>(null);

  const [date, setDate] = useState(dayKey(workout.date));
  const [notes, setNotes] = useState(workout.notes ?? "");
  const [durationMin, setDurationMin] = useState(workout.durationMin?.toString() ?? "");
  const [busy, setBusy] = useState(false);

  function addExercise(round: number) {
    const name = (newExerciseName[round] ?? "").trim();
    if (!name) return;
    if (exerciseLists[round].some((t) => t.name.toLowerCase() === name.toLowerCase())) return;
    setExerciseLists((prev) => ({ ...prev, [round]: [...prev[round], { name, targetReps: "" }] }));
    setRoundData((prev) => {
      const updated = { ...prev[round] };
      for (const p of participants) {
        updated[p.id] = { ...updated[p.id], [name]: { actualReps: "", actualWeight: "", completed: false } };
      }
      return { ...prev, [round]: updated };
    });
    setNewExerciseName((prev) => ({ ...prev, [round]: "" }));
  }

  function removeExercise(round: number, name: string) {
    setExerciseLists((prev) => ({ ...prev, [round]: prev[round].filter((t) => t.name !== name) }));
    setRoundData((prev) => {
      const updated = { ...prev[round] };
      for (const p of participants) {
        const rest = { ...updated[p.id] };
        delete rest[name];
        updated[p.id] = rest;
      }
      return { ...prev, [round]: updated };
    });
  }

  function setReps(round: number, personId: string, name: string, value: string) {
    setRoundData((prev) => ({
      ...prev,
      [round]: {
        ...prev[round],
        [personId]: {
          ...prev[round][personId],
          [name]: { ...prev[round][personId][name], actualReps: value, completed: Boolean(value) },
        },
      },
    }));
  }

  function setWeight(round: number, personId: string, name: string, value: string) {
    setRoundData((prev) => ({
      ...prev,
      [round]: {
        ...prev[round],
        [personId]: {
          ...prev[round][personId],
          [name]: { ...prev[round][personId][name], actualWeight: value },
        },
      },
    }));
  }

  function toggleTick(round: number, personId: string, name: string, target: string) {
    setRoundData((prev) => {
      const current = prev[round][personId][name];
      const completed = !current.completed;
      return {
        ...prev,
        [round]: {
          ...prev[round],
          [personId]: {
            ...prev[round][personId],
            [name]: { ...current, completed, actualReps: completed ? target : "" },
          },
        },
      };
    });
  }

  function duplicatePreviousRound(round: number) {
    setRoundData((prev) => ({
      ...prev,
      [round]: JSON.parse(JSON.stringify(prev[round - 1])),
    }));
    setExerciseLists((prev) => ({
      ...prev,
      [round]: JSON.parse(JSON.stringify(prev[round - 1])),
    }));
  }

  async function saveRound(round: number) {
    setSavingRound(round);
    try {
      await fetch(`/api/workouts/${workout.id}/rounds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          round,
          byPerson: participants.map((p) => ({
            personId: p.id,
            exercises: exerciseLists[round].map((t) => ({
              name: t.name,
              targetReps: t.targetReps,
              actualReps: roundData[round][p.id][t.name].actualReps || null,
              actualWeight: roundData[round][p.id][t.name].actualWeight || null,
              completed: roundData[round][p.id][t.name].completed,
            })),
          })),
        }),
      });
      setRoundSaved((prev) => ({ ...prev, [round]: true }));
      router.refresh();
    } finally {
      setSavingRound(null);
    }
  }

  async function saveDetails() {
    setBusy(true);
    try {
      await fetch(`/api/workouts/${workout.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          notes,
          durationMin: durationMin ? Number(durationMin) : null,
        }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this workout log? This can't be undone.")) return;
    setBusy(true);
    try {
      await fetch(`/api/workouts/${workout.id}`, { method: "DELETE" });
      router.push("/history");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const rounds = Array.from({ length: Math.max(workout.rounds, 1) }, (_, i) => i + 1);
  const completedCount = rounds.filter((r) => roundSaved[r]).length;
  const participantNames = participants.map((p) => p.name).join(", ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            Workout {workout.workoutType} {workout.phaseLabel ? `— ${workout.phaseLabel}` : ""}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {completedCount}/{rounds.length} round{rounds.length === 1 ? "" : "s"} logged
            {participantNames ? ` · ${participantNames}` : ""}
          </p>
        </div>
        <button className="btn-secondary text-red-500" onClick={remove} disabled={busy}>
          Delete
        </button>
      </div>

      <div className="card grid grid-cols-2 gap-4">
        <div>
          <label className="label">Date</label>
          <input
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            onBlur={saveDetails}
          />
        </div>
        <div>
          <label className="label">Duration (min, optional)</label>
          <input
            type="number"
            className="input"
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            onBlur={saveDetails}
          />
        </div>
      </div>

      {rounds.map((r) => (
        <div key={r} className="card flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="font-medium">
              Round {r} of {rounds.length}
            </p>
            <div className="flex items-center gap-2">
              {r > 1 && (
                <button className="btn-secondary text-xs" onClick={() => duplicatePreviousRound(r)}>
                  Same as round {r - 1}
                </button>
              )}
              {roundSaved[r] && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">✓ Saved</span>
              )}
            </div>
          </div>

          {!isGroup ? (
            // Solo workout — one text input per exercise.
            exerciseLists[r].map((t) => (
              <div key={t.name} className="flex flex-col gap-1.5 border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-slate-500">target: {t.targetReps || "—"}</p>
                  </div>
                  <button
                    className="shrink-0 text-slate-400 hover:text-red-500"
                    title="Remove this exercise from this round"
                    onClick={() => removeExercise(r, t.name)}
                  >
                    ✕
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    className="input"
                    placeholder={`e.g. ${t.targetReps || "done"}`}
                    value={roundData[r][participants[0].id][t.name]?.actualReps ?? ""}
                    onChange={(e) => setReps(r, participants[0].id, t.name, e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="weight"
                    value={roundData[r][participants[0].id][t.name]?.actualWeight ?? ""}
                    onChange={(e) => setWeight(r, participants[0].id, t.name, e.target.value)}
                  />
                </div>
              </div>
            ))
          ) : (
            // Shared workout — same exercises for everyone, tick each person off.
            exerciseLists[r].map((t) => (
              <div key={t.name} className="flex flex-col gap-1.5 border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-slate-500">target: {t.targetReps || "—"}</p>
                  </div>
                  <button
                    className="shrink-0 text-slate-400 hover:text-red-500"
                    title="Remove this exercise from this round"
                    onClick={() => removeExercise(r, t.name)}
                  >
                    ✕
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {participants.map((p) => {
                    const entry = roundData[r][p.id][t.name];
                    return (
                      <button
                        key={p.id}
                        className={entry.completed ? "btn-primary" : "btn-secondary"}
                        onClick={() => toggleTick(r, p.id, t.name, t.targetReps)}
                      >
                        {entry.completed ? "✓ " : ""}
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          <div className="flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <input
              className="input"
              placeholder="Add an exercise for this round…"
              value={newExerciseName[r] ?? ""}
              onChange={(e) => setNewExerciseName((prev) => ({ ...prev, [r]: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && addExercise(r)}
            />
            <button className="btn-secondary shrink-0" onClick={() => addExercise(r)}>
              Add
            </button>
          </div>

          <button
            className="btn-primary self-start"
            onClick={() => saveRound(r)}
            disabled={savingRound === r}
          >
            {savingRound === r ? "Saving…" : roundSaved[r] ? `Update round ${r}` : `Save round ${r}`}
          </button>
        </div>
      ))}

      <div className="card">
        <p className="label">Notes</p>
        <textarea
          className="input"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveDetails}
          placeholder="How did it feel? Anything to remember next time?"
        />
      </div>
    </div>
  );
}
