import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const body = await req.json();

  if (body.name !== undefined && !String(body.name).trim()) {
    return NextResponse.json({ error: "name can't be blank" }, { status: 400 });
  }
  if (body.heightCm !== undefined && body.heightCm !== null && !(Number(body.heightCm) > 0)) {
    return NextResponse.json({ error: "heightCm must be a positive number" }, { status: 400 });
  }

  const person = await prisma.person.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.sprintStartDate !== undefined
        ? { sprintStartDate: body.sprintStartDate ? new Date(body.sprintStartDate) : null }
        : {}),
      ...(body.heightCm !== undefined
        ? { heightCm: body.heightCm === null ? null : Number(body.heightCm) }
        : {}),
    },
  });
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
