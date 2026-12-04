import type { Metadata } from "next";
import { AdminSignIn } from "@/components/admin-sign-in";
import { MyEvents } from "@/components/my-events";
import { listEventsByCreator } from "@/lib/queries";
import { getAdminEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My events · VoteInTeams" };

export default async function AdminPage() {
  const email = await getAdminEmail();
  if (!email) {
    return <AdminSignIn />;
  }
  const events = await listEventsByCreator(email);
  return <MyEvents email={email} events={events} initialNow={Date.now()} />;
}
