export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-constants";

export async function GET() {
  const cookie = cookies().get(ADMIN_COOKIE_NAME)?.value;
  const authenticated = await verifyAdminSession(cookie);
  return NextResponse.json({ authenticated });
}
