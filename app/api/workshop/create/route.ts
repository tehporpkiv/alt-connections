export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { workshopPetitionSchema } from "@/lib/validation/schemas";
import { requireSameOrigin } from "@/lib/admin-auth";
import { clientIp, rateLimitSwept } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originCheck = requireSameOrigin(request);
  if (originCheck) return originCheck;

  const ip = clientIp(request);
  const rl = rateLimitSwept(`workshop-create:${ip}`, 10, 24 * 60 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Daily petition limit reached" }, { status: 429 });
  }

  try {
    const json = await request.json();
    const payload = workshopPetitionSchema.parse(json);

    const petition = await prisma.workshopPetition.create({
      data: {
        displayName: payload.displayName,
        contactEmail: payload.contactEmail || null,
        message: payload.message,
        sourceWords: payload.sourceWords
      }
    });

    return NextResponse.json({ ok: true, id: petition.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid petition payload" }, { status: 400 });
  }
}
