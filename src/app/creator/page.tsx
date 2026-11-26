import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function CreatorIndex() {
  const u = await getCurrentUser();
  redirect(u ? "/journal" : "/login?next=/creator/new");
}
