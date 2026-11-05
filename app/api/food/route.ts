import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MEAL_SLOTS } from "@/lib/food";

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") ?? "180");
  const personId = req.nextUrl.searchParams.get("personId");
  const since = new Date();
  since.setDate(since.getDate() - days);

  const logs = await prisma.foodLog.findMany({
    where: { date: { gte: since }, ...(personId ? { personId } : {}) },
    orderBy: { date: "desc" },
  });
  return NextResponse.json(logs);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body.personId) return NextResponse.json({ error: "personId is required" }, { status: 400 });
  if (!body.name || !String(body.name).trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  if (!MEAL_SLOTS.includes(body.mealSlot)) {
    return NextResponse.json({ error: "mealSlot is invalid" }, { status: 400 });
  }
  const log = await prisma.foodLog.create({
    data: {
      personId: body.personId,
      mealSlot: body.mealSlot,
      name: String(body.name).trim(),
      calories:
        body.calories !== undefined && body.calories !== null && body.calories !== ""
          ? Number(body.calories)
          : null,
      isCustom: Boolean(body.isCustom),
      date: body.date ? new Date(body.date) : new Date(),
    },
  });
  return NextResponse.json(log, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await prisma.foodLog.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
