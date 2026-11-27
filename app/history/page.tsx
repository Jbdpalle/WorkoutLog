import { prisma } from "@/lib/prisma";
import { getOrCreatePeople } from "@/lib/people";
import { HistoryClient } from "@/components/HistoryClient";

export const dynamic = "force-dynamic";

async function getSettings() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.settings.create({ data: { id: 1 } });
}

export default async function HistoryPage() {
  const [workouts, waterLogs, sleepLogs, weightLogs, people, settings] = await Promise.all([
    prisma.workoutLog.findMany({
      orderBy: { date: "desc" },
      take: 100,
      include: {
        exercises: { orderBy: [{ round: "asc" }, { order: "asc" }] },
        participants: { include: { person: true } },
      },
    }),
    prisma.waterLog.findMany({ orderBy: { date: "desc" }, take: 200 }),
    prisma.sleepLog.findMany({ orderBy: { date: "desc" }, take: 200 }),
    prisma.weightLog.findMany({ orderBy: { date: "desc" }, take: 200, include: { person: true } }),
    getOrCreatePeople(),
    getSettings(),
  ]);

  return (
    <HistoryClient
      workouts={workouts}
      waterLogs={waterLogs}
      sleepLogs={sleepLogs}
      weightLogs={weightLogs}
      people={people}
      weightUnit={(settings.weightUnit as "kg" | "lbs") ?? "kg"}
      waterGoalMl={settings.waterGoalMl}
      sleepGoalHrs={settings.sleepGoalHrs}
    />
  );
}
