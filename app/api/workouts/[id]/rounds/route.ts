import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Saves (or re-saves) one round of a workout, for every participant at
 * once. Idempotent: replaces whatever was stored for that round, so it
 * doubles as the edit path for a round you already logged.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const round = Number(body.round);
  const byPerson = Array.isArray(body.byPerson) ? body.byPerson : [];

  if (!Number.isInteger(round) || round < 1) {
    return NextResponse.json({ error: "round must be a positive integer" }, { status: 400 });
  }

  const workout = await prisma.workoutLog.findUnique({ where: { id } });
  if (!workout) return NextResponse.json({ error: "not found" }, { status: 404 });

  const rows: {
    workoutId: string;
    round: number;
    personId: string;
    name: string;
    targetReps: string | null;
    actualReps: string | null;
    actualWeight: string | null;
    completed: boolean;
    order: number;
  }[] = [];
  for (const entry of byPerson) {
    if (!entry.personId) continue;
    const exercises = Array.isArray(entry.exercises) ? entry.exercises : [];
    exercises.forEach((e: any, i: number) => {
      rows.push({
        workoutId: id,
        round,
        personId: entry.personId,
        name: e.name,
        targetReps: e.targetReps ?? null,
        actualReps: e.actualReps ?? null,
        actualWeight: e.actualWeight ?? null,
        completed: Boolean(e.completed),
        order: i,
      });
    });
  }

  await prisma.$transaction([
    prisma.exercise.deleteMany({ where: { workoutId: id, round } }),
    prisma.exercise.createMany({ data: rows }),
  ]);

  const updated = await prisma.workoutLog.findUnique({
    where: { id },
    include: {
      exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
      participants: { include: { person: true } },
    },
  });
  return NextResponse.json(updated);
}
