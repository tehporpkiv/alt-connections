export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { BoardStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { submissionPayloadSchema } from "@/lib/validation/schemas";
import { requireSameOrigin } from "@/lib/admin-auth";
import { clientIp, rateLimitSwept } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originCheck = requireSameOrigin(request);
  if (originCheck) return originCheck;

  const ip = clientIp(request);
  const rl = rateLimitSwept(`submit-board:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Too many submissions" }, { status: 429 });
  }

  try {
    const json = await request.json();
    const payload = submissionPayloadSchema.parse({ ...json, status: "submission" });

    const created = await prisma.speedSubmission.create({
      data: {
        displayName: payload.displayName || payload.authorName,
        email: payload.email || null,
        sourceWords: payload.sourceWords,
        groups: payload.groups,
        labels: payload.groups.map((group) => group.label),
        notes: payload.notes,
        authorName: payload.authorName,
        originalWorkAck: Boolean(payload.originalWorkAck),
        status: BoardStatus.submission
      }
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid submission payload" }, { status: 400 });
  }
}
