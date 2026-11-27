import { prisma } from "@/lib/prisma";
import { getOrCreatePeople } from "@/lib/people";
import { SprintClient } from "@/components/SprintClient";

export const dynamic = "force-dynamic";

async function getSettings() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.settings.create({ data: { id: 1 } });
}

export default async function SprintPage() {
  const since = new Date();
  since.setDate(since.getDate() - 180);

  const [people, settings, habitLogs, waistLogs, weightLogs, workouts] = await Promise.all([
    getOrCreatePeople(),
    getSettings(),
    prisma.habitLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "asc" } }),
    prisma.waistLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.weightLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.workoutLog.findMany({
      where: { date: { gte: since } },
      orderBy: { date: "desc" },
      include: {
        exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
        participants: true,
      },
    }),
  ]);

  return (
    <SprintClient
      people={people}
      weightUnit={(settings.weightUnit as "kg" | "lbs") ?? "kg"}
      waistUnit={(settings.waistUnit as "cm" | "in") ?? "cm"}
      habitLogs={habitLogs}
      waistLogs={waistLogs}
      weightLogs={weightLogs}
      workouts={workouts}
    />
  );
}
