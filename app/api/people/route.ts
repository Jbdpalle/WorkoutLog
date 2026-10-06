import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreatePeople } from "@/lib/people";

export async function GET() {
  const people = await getOrCreatePeople();
  return NextResponse.json(people);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });

  const count = await prisma.person.count();
  const person = await prisma.person.create({
    data: { name, order: count },
  });
  return NextResponse.json(person, { status: 201 });
}
