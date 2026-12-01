import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-constants";
import { isSameOrigin, verifyAdminSession } from "@/lib/admin-auth-core";

export { isAdminPasswordValid, mintAdminSession, verifyAdminSession, isSameOrigin } from "@/lib/admin-auth-core";

export function unauthorizedJson() {
  return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
}

export function forbiddenJson(reason = "Forbidden") {
  return NextResponse.json({ ok: false, error: reason }, { status: 403 });
}

export async function isAdminRequest(): Promise<boolean> {
  const cookie = cookies().get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSession(cookie);
}

export async function requireAdmin(): Promise<NextResponse | null> {
  if (!(await isAdminRequest())) return unauthorizedJson();
  return null;
}

export function requireSameOrigin(request: Request): NextResponse | null {
  if (!isSameOrigin(request)) return forbiddenJson("Cross-origin request rejected");
  return null;
}

export async function requireAdminWithCsrf(request: Request): Promise<NextResponse | null> {
  const origin = requireSameOrigin(request);
  if (origin) return origin;
  return requireAdmin();
}
