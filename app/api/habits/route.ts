import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { startOfDay } from "@/lib/dates";

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") ?? "90");
  const personId = req.nextUrl.searchParams.get("personId");
  const since = new Date();
  since.setDate(since.getDate() - days);

  const logs = await prisma.habitLog.findMany({
    where: { date: { gte: startOfDay(since) }, ...(personId ? { personId } : {}) },
    orderBy: { date: "asc" },
  });
  return NextResponse.json(logs);
}

/** Upserts the habit scorecard for one person's day — one row per person per day. */
export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body.personId) return NextResponse.json({ error: "personId is required" }, { status: 400 });

  const day = startOfDay(body.date ? new Date(body.date) : new Date());
  const nextDay = new Date(day);
  nextDay.setDate(nextDay.getDate() + 1);

  const fields = {
    ...(body.trained !== undefined ? { trained: Boolean(body.trained) } : {}),
    ...(body.protein !== undefined ? { protein: Boolean(body.protein) } : {}),
    ...(body.dinnerBy7 !== undefined ? { dinnerBy7: Boolean(body.dinnerBy7) } : {}),
    ...(body.noTakeout !== undefined ? { noTakeout: Boolean(body.noTakeout) } : {}),
    ...(body.sleptWell !== undefined ? { sleptWell: Boolean(body.sleptWell) } : {}),
  };

  const existing = await prisma.habitLog.findFirst({
    where: { personId: body.personId, date: { gte: day, lt: nextDay } },
  });

  const log = existing
    ? await prisma.habitLog.update({ where: { id: existing.id }, data: fields })
    : await prisma.habitLog.create({ data: { personId: body.personId, date: day, ...fields } });

  return NextResponse.json(log, { status: existing ? 200 : 201 });
}
