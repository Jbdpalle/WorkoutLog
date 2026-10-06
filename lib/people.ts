import { prisma } from "@/lib/prisma";

/** Every install has at least one person ("Me", seeded lazily on first use). */
export async function getOrCreatePeople() {
  const people = await prisma.person.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
  if (people.length > 0) return people;

  const me = await prisma.person.create({ data: { name: "Me", isDefault: true, order: 0 } });
  return [me];
}

export async function getDefaultPerson() {
  const people = await getOrCreatePeople();
  return people.find((p) => p.isDefault) ?? people[0];
}
