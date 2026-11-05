import { prisma } from "@/lib/prisma";
import { getOrCreatePeople } from "@/lib/people";
import { JourneyClient } from "@/components/JourneyClient";

export const dynamic = "force-dynamic";

async function getSettings() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.settings.create({ data: { id: 1 } });
}

export default async function JourneyPage() {
  const since = new Date();
  since.setDate(since.getDate() - 90);

  const [people, settings, weightLogs, waistLogs, foodLogs, waterLogs, workouts] = await Promise.all([
    getOrCreatePeople(),
    getSettings(),
    prisma.weightLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.waistLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.foodLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.waterLog.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } }),
    prisma.workoutLog.findMany({
      where: { date: { gte: since } },
      orderBy: { date: "desc" },
      include: {
        exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
        participants: { include: { person: true } },
      },
    }),
  ]);

  return (
    <JourneyClient
      people={people}
      weightUnit={(settings.weightUnit as "kg" | "lbs") ?? "kg"}
      waistUnit={(settings.waistUnit as "cm" | "in") ?? "cm"}
      weightLogs={weightLogs}
      waistLogs={waistLogs}
      foodLogs={foodLogs}
      waterLogs={waterLogs}
      workouts={workouts}
    />
  );
}
