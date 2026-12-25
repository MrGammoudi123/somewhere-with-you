import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import Standalone from "./standalone";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bedroom · Somewhere With You", robots: { index: false } };

/** A direct door to the same shared bedroom, for signed-in players only. */
export default async function Page() {
  const me = await getMe().catch(() => null);
  if (!me) redirect("/");
  return <Standalone />;
}
