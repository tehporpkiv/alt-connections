export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scorePayloadSchema } from "@/lib/validation/schemas";
import { toStartOfDay } from "@/lib/utils";
import { requireSameOrigin } from "@/lib/admin-auth";
import { clientIp, rateLimitSwept } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originCheck = requireSameOrigin(request);
  if (originCheck) return originCheck;

  const ip = clientIp(request);
  const rl = rateLimitSwept(`submit-score:${ip}`, 10, 60 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Too many submissions" }, { status: 429 });
  }

  try {
    const json = await request.json();
    if (typeof json !== "object" || json === null) {
      return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
    }
    const payload = scorePayloadSchema.parse(json);

    // Clamp playDate to today UTC — reject scores claiming other dates.
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    let playDate = todayUtc;
    if (payload.playDate) {
      const proposed = toStartOfDay(new Date(payload.playDate));
      // Only accept today. Prevents backdated / future-dated leaderboard pollution.
      if (proposed.getTime() !== todayUtc.getTime()) {
        return NextResponse.json({ ok: false, error: "playDate must be today" }, { status: 400 });
      }
      playDate = proposed;
    }

    const created = await prisma.userScore.create({
      data: {
        playerName: payload.playerName,
        scoreTotal: payload.scoreTotal,
        round1Score: payload.roundScores[0],
        round2Score: payload.roundScores[1],
        round3Score: payload.roundScores[2],
        round4Score: payload.roundScores[3],
        totalTimeRemaining: payload.totalTimeRemaining,
        playDate
      }
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid score payload" }, { status: 400 });
  }
}
