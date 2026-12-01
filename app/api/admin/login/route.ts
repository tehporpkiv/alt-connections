export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { isAdminPasswordValid, mintAdminSession, requireSameOrigin } from "@/lib/admin-auth";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-constants";
import { clientIp, rateLimitSwept } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originCheck = requireSameOrigin(request);
  if (originCheck) return originCheck;

  const ip = clientIp(request);
  const rl = rateLimitSwept(`admin-login:${ip}`, 5, 10 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  const body = await request.json().catch(() => null);
  const password = body?.password;
  if (typeof password !== "string" || password.length === 0 || password.length > 256) {
    return NextResponse.json({ ok: false, error: "Password required" }, { status: 400 });
  }

  if (!isAdminPasswordValid(password)) {
    return NextResponse.json({ ok: false, error: "Invalid password" }, { status: 401 });
  }

  const token = await mintAdminSession();
  if (!token) {
    return NextResponse.json({ ok: false, error: "ADMIN_SESSION_TOKEN is not configured" }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24
  });
  return response;
}
