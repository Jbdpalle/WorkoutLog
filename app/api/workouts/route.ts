import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDefaultPerson } from "@/lib/people";

export async function GET(req: NextRequest) {
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "50");
  const workouts = await prisma.workoutLog.findMany({
    orderBy: { date: "desc" },
    take: limit,
    include: {
      exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
      participants: { include: { person: true } },
    },
  });
  return NextResponse.json(workouts);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body.workoutType) {
    return NextResponse.json({ error: "workoutType is required" }, { status: 400 });
  }

  let participantIds: string[] = Array.isArray(body.participantIds) ? body.participantIds : [];
  if (participantIds.length === 0) {
    const fallback = await getDefaultPerson();
    if (fallback) participantIds = [fallback.id];
  }

  const workout = await prisma.workoutLog.create({
    data: {
      date: body.date ? new Date(body.date) : new Date(),
      workoutType: body.workoutType,
      phaseLabel: body.phaseLabel ?? null,
      programDay: body.programDay ?? null,
      rounds: body.rounds ?? 2,
      durationMin: body.durationMin ?? null,
      notes: body.notes ?? null,
      participants: {
        create: participantIds.map((personId) => ({ personId })),
      },
    },
    include: {
      exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
      participants: { include: { person: true } },
    },
  });
  return NextResponse.json(workout, { status: 201 });
}
