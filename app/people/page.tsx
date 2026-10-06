import { getOrCreatePeople } from "@/lib/people";
import { PeopleManager } from "@/components/PeopleManager";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const people = await getOrCreatePeople();
  return <PeopleManager people={people} />;
}
