import { prisma } from "@/lib/prisma";
import { getProgramDay, getWeeklyPlan } from "@/lib/program";
import { getOrCreatePeople } from "@/lib/people";
import { DashboardClient } from "@/components/DashboardClient";

// This page reads live data straight from the database on every request —
// without this, Next.js prerenders it once at build time and every visit
// would show whatever the database looked like when `next build` ran.
export const dynamic = "force-dynamic";

async function getSettings() {
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.settings.create({ data: { id: 1 } });
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export default async function DashboardPage() {
  const settings = await getSettings();

  const today = startOfDay(new Date());

  const since = new Date();
  since.setDate(since.getDate() - 13); // 14-day window including today
  const sinceStart = startOfDay(since);

  // Weight/BMI's "last recorded" needs the latest entry regardless of how
  // long ago it was, not just a recent window — otherwise someone who
  // hasn't logged in a couple weeks would wrongly see "nothing recorded".
  const weightSince = new Date();
  weightSince.setDate(weightSince.getDate() - 89);

  const [waterTodayLogs, sleepTodayLog, people, weightLogs, habitLogs, foodLogs] = await Promise.all([
    prisma.waterLog.findMany({ where: { date: { gte: today } } }),
    prisma.sleepLog.findFirst({ where: { date: { gte: today } } }),
    getOrCreatePeople(),
    prisma.weightLog.findMany({
      where: { date: { gte: startOfDay(weightSince) } },
      orderBy: { date: "asc" },
    }),
    prisma.habitLog.findMany({
      where: { date: { gte: sinceStart } },
      orderBy: { date: "asc" },
    }),
    prisma.foodLog.findMany({
      where: { date: { gte: sinceStart } },
      orderBy: { date: "asc" },
    }),
  ]);

  const todayWaterMl = waterTodayLogs.reduce((sum, w) => sum + w.amountMl, 0);

  const programInfo = getProgramDay(settings.programStartDate, new Date());
  const weeklyPlan = getWeeklyPlan(settings.programStartDate, new Date());

  return (
    <DashboardClient
      settings={settings}
      todayWaterMl={todayWaterMl}
      todaySleep={sleepTodayLog}
      programInfo={programInfo}
      weeklyPlan={weeklyPlan}
      people={people}
      weightLogs={weightLogs}
      habitLogs={habitLogs}
      foodLogs={foodLogs}
    />
  );
}
