export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { HiddenColor } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { boardPayloadSchema } from "@/lib/validation/schemas";
import { requireAdminWithCsrf } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const gate = await requireAdminWithCsrf(request);
  if (gate) return gate;

  try {
    const json = await request.json();
    const payload = boardPayloadSchema.parse(json);

    const board = await prisma.speedBoard.create({
      data: {
        title: payload.title,
        sourceWords: payload.sourceWords,
        difficulty: payload.difficulty,
        status: payload.status,
        authorName: payload.authorName,
        notes: payload.notes,
        groups: {
          create: payload.groups.map((group, index) => ({
            groupIndex: index,
            label: group.label,
            words: group.words,
            hiddenColor: (group.hiddenColor ?? ["yellow", "green", "blue", "purple"][index]) as HiddenColor
          }))
        }
      }
    });

    return NextResponse.json({ ok: true, id: board.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid board payload" }, { status: 400 });
  }
}
