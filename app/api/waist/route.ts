import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") ?? "180");
  const personId = req.nextUrl.searchParams.get("personId");
  const since = new Date();
  since.setDate(since.getDate() - days);

  const logs = await prisma.waistLog.findMany({
    where: { date: { gte: since }, ...(personId ? { personId } : {}) },
    orderBy: { date: "desc" },
  });
  return NextResponse.json(logs);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const waistCm = Number(body.waistCm);
  if (!body.personId) return NextResponse.json({ error: "personId is required" }, { status: 400 });
  if (!Number.isFinite(waistCm) || waistCm <= 0) {
    return NextResponse.json({ error: "waistCm must be a positive number" }, { status: 400 });
  }
  const log = await prisma.waistLog.create({
    data: {
      personId: body.personId,
      waistCm,
      photoTaken: Boolean(body.photoTaken),
      date: body.date ? new Date(body.date) : new Date(),
    },
  });
  return NextResponse.json(log, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await prisma.waistLog.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const log = await prisma.waistLog.update({
    where: { id: body.id },
    data: {
      ...(body.waistCm !== undefined ? { waistCm: Number(body.waistCm) } : {}),
      ...(body.photoTaken !== undefined ? { photoTaken: Boolean(body.photoTaken) } : {}),
      ...(body.date !== undefined ? { date: new Date(body.date) } : {}),
    },
  });
  return NextResponse.json(log);
}
