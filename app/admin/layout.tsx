import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminRequest } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get("x-pathname") ?? "";
  if (pathname === "/admin/login") return <>{children}</>;
  const ok = await isAdminRequest();
  if (!ok) redirect("/admin/login");
  return <>{children}</>;
}
