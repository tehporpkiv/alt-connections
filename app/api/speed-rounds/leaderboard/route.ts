export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeParseDate, toStartOfDay } from "@/lib/utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date");
  const parsed = dateParam ? safeParseDate(dateParam) : new Date();
  if (!parsed) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }
  const day = toStartOfDay(parsed);

  const scores = await prisma.userScore.findMany({
    where: { playDate: day },
    orderBy: [{ scoreTotal: "desc" }, { totalTimeRemaining: "desc" }, { completionTs: "asc" }],
    take: 100
  });

  return NextResponse.json({ playDate: day.toISOString(), entries: scores });
}
