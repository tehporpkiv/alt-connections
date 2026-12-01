import { redirect } from "next/navigation";
import { isAdminRequest } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function WorkshopAdminLayout({ children }: { children: React.ReactNode }) {
  const ok = await isAdminRequest();
  if (!ok) redirect("/admin/login?next=/workshop/admin/new");
  return <>{children}</>;
}
