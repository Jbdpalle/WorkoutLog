import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });

  const person = await prisma.person.update({ where: { id }, data: { name } });
  return NextResponse.json(person);
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;

  const [weightCount, exerciseCount, participantCount] = await Promise.all([
    prisma.weightLog.count({ where: { personId: id } }),
    prisma.exercise.count({ where: { personId: id } }),
    prisma.workoutParticipant.count({ where: { personId: id } }),
  ]);
  if (weightCount + exerciseCount + participantCount > 0) {
    return NextResponse.json(
      { error: "This person has logged data — remove their workouts and weight entries first, or keep them." },
      { status: 409 }
    );
  }

  await prisma.person.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
