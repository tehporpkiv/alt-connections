export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-constants";
import { requireSameOrigin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const originCheck = requireSameOrigin(request);
  if (originCheck) return originCheck;

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });
  return response;
}
